// Derives from a game's play record how far it is and whose move it is. Shared by the
// game list of the app and the notifications of the service worker, so it must not
// depend on the DOM.

import type { IMagGamePlayState } from './api-mag';
import { GameState } from './IApiGame';
import type { IMagPlayer } from './models';

/** Shown as the opponent's name until a random game has one. */
export const RANDOM_OPPONENT_NAME = 'Zufälliger Gegner';

export interface IGameProgress {
    state: GameState;
    gameOver: boolean;
    /** Whose move it is, or was when the game ended early. */
    myMove: boolean;
    /** The user id that gave up or declined the invite, if any. */
    resignedBy: string | null;
    yourAnswers: number[];
    opponentAnswers: number[];
}

/**
 * `opponent` is missing in a random game nobody was matched into yet. `isReceivedInvite`
 * marks an invite we have not accepted yet.
 */
export function gameProgress(
    play: IMagGamePlayState,
    myUserId: string,
    opponent: IMagPlayer | undefined,
    isReceivedInvite: boolean,
): IGameProgress {
    const answersInOrder = (answersByRound: Map<number, number[]>): number[] =>
        play.rounds.flatMap(round => answersByRound.get(round.roundIndex) ?? []);

    // A declined invite is shown like a game the decliner gave up.
    const resignedBy = play.resignedByUserId ?? play.declinedByUserId;
    const myRoundsDone = play.myAnswersByRound.size;
    const opponentRoundsDone = play.opponentAnswersByRound.size;
    const gameOver =
        resignedBy != null ||
        play.roomFinished ||
        (myRoundsDone >= play.totalRounds && opponentRoundsDone >= play.totalRounds);

    let state: GameState;
    if (resignedBy != null) {
        state = GameState.GAVE_UP;
    } else if (gameOver) {
        state = GameState.FINISHED;
    } else if (isReceivedInvite) {
        state = GameState.REQUESTED;
    } else if (opponent == null) {
        state = GameState.NEW_RANDOM_GAME;
    } else if (myRoundsDone === 0 && opponentRoundsDone === 0 && !opponent.active) {
        state = GameState.REQUESTED;
    } else {
        state = GameState.ACTIVE;
    }

    // Before round 0 is played the first mover is the invitee: a friend game is
    // pending on the inviter's side until the invitee accepts and plays. In a random
    // game without an opponent we start. A bot only starts a game that we invited it to.
    const botWaitsForUs = opponent?.isBot === true && play.invitedByUserId !== String(myUserId);
    const iAmFirstMover =
        play.firstMoverUserId == null
            ? isReceivedInvite || opponent == null || botWaitsForUs
            : play.firstMoverUserId === String(myUserId);
    // Who is a round behind has to catch up. With equal counts it is the turn of the
    // first mover of the next round, who picks its category.
    const myMove =
        myRoundsDone === opponentRoundsDone
            ? (myRoundsDone % 2 === 0) === iAmFirstMover
            : opponentRoundsDone > myRoundsDone;

    return {
        state,
        gameOver,
        myMove,
        resignedBy,
        yourAnswers: answersInOrder(play.myAnswersByRound),
        opponentAnswers: answersInOrder(play.opponentAnswersByRound),
    };
}
