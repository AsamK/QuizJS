// What the service worker shows for a push: the few game fields a notification
// needs, derived straight from a MAG refresh (without the DOM-bound mapping in
// api.ts), and the notifications for what changed since the last seen list.
// The state / your_turn derivation mirrors mapRoomToGame() in api.ts; keep the
// two in step.

import {
    magClassicGameRooms,
    magReadGamePlayState,
    magRefreshGames,
    magRoomPlayers,
} from '../api/api-mag';
import type { MagRawFetch } from '../api/api-mag';
import { GameState } from '../api/IApiGame';
import type { IMagAuth, IMagMultiplayerRefreshResponse } from '../api/models';

/**
 * The compact per-game snapshot the diff works on, small enough to persist in
 * IndexedDB between pushes (only `opponent_answers.length` is compared).
 */
export interface INotifyGame {
    game_id: number;
    state: GameState;
    your_turn: boolean;
    opponent_answers: number[];
    opponent: { name: string };
}

/** Same stable room-id → numeric game-id hash as roomToGameId() in api.ts, so
 * the ids in notifications match the ones the running app uses. */
function roomToGameId(roomId: string): number {
    let hash = 0;
    for (let i = 0; i < roomId.length; i++) {
        hash = (hash * 31 + roomId.codePointAt(i)!) % 2_147_483_647;
    }
    return hash;
}

/** The notification-relevant state of every classic game in a refresh. */
export function magNotifyGames(
    refresh: IMagMultiplayerRefreshResponse,
    auth: IMagAuth,
): INotifyGame[] {
    const myUserId = auth.userId;
    return magClassicGameRooms(refresh).map(({ room, inviter }) => {
        const { opponent } = magRoomPlayers(room, auth, inviter);
        const awaitingRandomOpponent = opponent == null;
        const play = magReadGamePlayState(room, myUserId);
        const resignedBy = play.resignedByUserId ?? play.declinedByUserId;

        const opponentAnswers: number[] = [];
        for (const round of play.rounds) {
            opponentAnswers.push(...(play.opponentAnswersByRound.get(round.roundIndex) ?? []));
        }

        const myRoundsDone = play.myAnswersByRound.size;
        const opponentRoundsDone = play.opponentAnswersByRound.size;
        const opponentActive = opponent?.active ?? false;
        const gameOver =
            resignedBy != null ||
            play.roomFinished ||
            (myRoundsDone >= play.totalRounds && opponentRoundsDone >= play.totalRounds);

        let state: GameState;
        if (resignedBy != null) {
            state = GameState.GAVE_UP;
        } else if (gameOver) {
            state = GameState.FINISHED;
        } else if (inviter != null) {
            state = GameState.REQUESTED;
        } else if (awaitingRandomOpponent) {
            state = GameState.NEW_RANDOM_GAME;
        } else if (myRoundsDone === 0 && opponentRoundsDone === 0 && !opponentActive) {
            state = GameState.REQUESTED;
        } else {
            state = GameState.ACTIVE;
        }

        // A bot only starts a game that we invited it to.
        const botWaitsForUs = opponent?.isBot === true && play.invitedByUserId !== myUserId;
        const effectiveFirstMover =
            play.firstMoverUserId ??
            (inviter != null || awaitingRandomOpponent || botWaitsForUs
                ? String(myUserId)
                : (opponent?.userId ?? ''));
        const iAmFirstMover = effectiveFirstMover === String(myUserId);
        let yourTurn: boolean;
        if (gameOver) {
            yourTurn = false;
        } else if (opponentRoundsDone > myRoundsDone) {
            yourTurn = true;
        } else if (myRoundsDone > opponentRoundsDone) {
            yourTurn = false;
        } else {
            yourTurn = myRoundsDone % 2 === 0 ? iAmFirstMover : !iAmFirstMover;
        }

        return {
            game_id: roomToGameId(room.id),
            state,
            your_turn: yourTurn,
            opponent_answers: opponentAnswers,
            opponent: { name: opponent ? opponent.name : 'Zufälliger Gegner' },
        };
    });
}

/** Load the current game list as compact notification snapshots. */
export async function fetchNotifyGames(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<INotifyGame[]> {
    return magNotifyGames(await magRefreshGames(fetchRaw, auth), auth);
}

export interface IGameNotification {
    gameId: number;
    title: string;
    body: string;
}

/** Notifications for what opponents did between two game lists. */
export function gameNotifications(
    previous: readonly INotifyGame[],
    next: readonly INotifyGame[],
): IGameNotification[] {
    const previousGames = new Map(previous.map(game => [game.game_id, game]));
    return next.flatMap(game => {
        const before = previousGames.get(game.game_id);
        const name = game.opponent.name;
        if (game.state === GameState.REQUESTED && game.your_turn) {
            return before?.state === GameState.REQUESTED && before.your_turn
                ? []
                : [
                      {
                          gameId: game.game_id,
                          title: 'Neue Spielanfrage',
                          body: `${name} hat dich zu einem Spiel herausgefordert.`,
                      },
                  ];
        }
        if (before == null || game.opponent_answers.length <= before.opponent_answers.length) {
            return [];
        }
        return [
            {
                gameId: game.game_id,
                title: `${name} hat gespielt`,
                body:
                    game.state === GameState.FINISHED
                        ? 'Das Spiel ist beendet.'
                        : game.your_turn
                          ? 'Du bist dran.'
                          : 'Die Runde ist beendet.',
            },
        ];
    });
}
