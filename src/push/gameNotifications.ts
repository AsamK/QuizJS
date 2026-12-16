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
import { gameIdOfRoom } from '../utils/gameId';

/**
 * The compact per-game snapshot the diff works on, small enough to persist in
 * IndexedDB between pushes (only `opponent_answers.length` is compared).
 */
export interface INotifyGame {
    game_id: number;
    state: GameState;
    your_turn: boolean;
    turn_reminder_at: number | null;
    opponent_answers: number[];
    opponent: { name: string };
}

/** How a game ended early, when that is news for the user. */
type GameEnding = 'opponent_gave_up' | 'opponent_declined' | 'opponent_timed_out' | 'you_timed_out';

/** A freshly loaded game, with the details only its notification needs. */
export interface INotifyGameUpdate extends INotifyGame {
    opponent_user_id: string | null;
    ending: GameEnding | null;
}

/** The notification-relevant state of every classic game in a refresh. */
export function magNotifyGames(
    refresh: IMagMultiplayerRefreshResponse,
    auth: IMagAuth,
): INotifyGameUpdate[] {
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
        // Whose move it is, or was when the game ended early.
        let myMove: boolean;
        if (opponentRoundsDone > myRoundsDone) {
            myMove = true;
        } else if (myRoundsDone > opponentRoundsDone) {
            myMove = false;
        } else {
            myMove = myRoundsDone % 2 === 0 ? iAmFirstMover : !iAmFirstMover;
        }

        let ending: GameEnding | null = null;
        if (resignedBy != null) {
            // Giving up or declining ourselves (on any device) is no news.
            if (resignedBy !== String(myUserId)) {
                ending = play.resignedByUserId == null ? 'opponent_declined' : 'opponent_gave_up';
            }
        } else if (play.timedOut && !awaitingRandomOpponent) {
            ending = myMove ? 'you_timed_out' : 'opponent_timed_out';
        }

        return {
            game_id: gameIdOfRoom(room.id),
            state,
            your_turn: !gameOver && myMove,
            turn_reminder_at: play.turnReminderAt,
            opponent_answers: opponentAnswers,
            opponent: { name: opponent ? opponent.name : 'Zufälliger Gegner' },
            opponent_user_id: opponent ? String(opponent.userId) : null,
            ending,
        };
    });
}

/** Load the current game list as compact notification snapshots. */
export async function fetchNotifyGames(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<INotifyGameUpdate[]> {
    return magNotifyGames(await magRefreshGames(fetchRaw, auth), auth);
}

export interface IGameNotification {
    gameId: number;
    title: string;
    body: string;
}

/** The notification for a game that ended early. */
function endingNotification(ending: GameEnding, name: string): Omit<IGameNotification, 'gameId'> {
    switch (ending) {
        case 'opponent_gave_up':
            return { title: `${name} hat aufgegeben`, body: 'Du hast gewonnen.' };
        case 'opponent_declined':
            return { title: `${name} hat abgelehnt`, body: 'Deine Spielanfrage wurde abgelehnt.' };
        case 'opponent_timed_out':
            return { title: `Die Zeit von ${name} ist abgelaufen`, body: 'Du hast gewonnen.' };
        case 'you_timed_out':
            return {
                title: `Dein Spiel gegen ${name} ist abgelaufen`,
                body: 'Du hast nicht rechtzeitig gespielt.',
            };
    }
}

function isOver(game: INotifyGame): boolean {
    return game.state === GameState.FINISHED || game.state === GameState.GAVE_UP;
}

/** Notifications for what happened between two game lists. */
export function gameNotifications(
    previous: readonly INotifyGame[],
    next: readonly INotifyGameUpdate[],
): IGameNotification[] {
    const previousGames = new Map(previous.map(game => [game.game_id, game]));
    return next.flatMap(game => {
        const before = previousGames.get(game.game_id);
        const name = game.opponent.name;
        if (game.ending != null) {
            return before == null || isOver(before)
                ? []
                : [{ gameId: game.game_id, ...endingNotification(game.ending, name) }];
        }
        const reminded =
            game.turn_reminder_at != null && game.turn_reminder_at !== before?.turn_reminder_at;
        if (game.your_turn && reminded) {
            return [
                {
                    gameId: game.game_id,
                    title: `${name} wartet auf dich`,
                    body: 'Das Spiel läuft in weniger als einem Tag ab.',
                },
            ];
        }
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
        const finished = game.state === GameState.FINISHED;
        // The opponent can upload the round we started before the next one that they
        // start: it is our turn only after both.
        if (!finished && !game.your_turn) {
            return [];
        }
        return [
            {
                gameId: game.game_id,
                title: `${name} hat gespielt`,
                body: finished ? 'Das Spiel ist beendet.' : 'Du bist dran.',
            },
        ];
    });
}
