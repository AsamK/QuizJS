import { GameState } from '../api/IApiGame';
import { CATEGORIES_PER_ROUND, QUESTIONS_PER_ROUND } from '../consts';

import type { IGameState, IQuizState } from './interfaces/IAppStore';
import type { IGame } from './interfaces/IGame';
import type { IQuestion } from './interfaces/IQuestion';

export function getGameStateOrDefault(
    state: Map<number, IGameState>,
    gameId?: number | null,
): IGameState {
    const s = gameId == null ? null : state.get(gameId);
    if (s) {
        return s;
    }

    return getDefaultGameState();
}

/** Whether the game was not finished, given up or timed out yet. */
export function isGameRunning({ state }: IGame): boolean {
    return (
        state === GameState.ACTIVE ||
        state === GameState.REQUESTED ||
        state === GameState.NEW_RANDOM_GAME
    );
}

/** Whether our turn is over once we have given `answersLength` answers in total. */
export function isTurnOver(game: IGame, answersLength: number, questionsLength: number): boolean {
    return (
        game.opponent_answers.length + QUESTIONS_PER_ROUND <= answersLength ||
        answersLength >= questionsLength / CATEGORIES_PER_ROUND
    );
}

/**
 * Whether the backend already had more of our answers than `game` shows. The game
 * list can be outdated for hours; such a game must not be played, because its open
 * round was already played.
 */
export function isGameOutdated(game: IGame, gameState: IGameState): boolean {
    return game.your_answers.length < gameState.current_answers_length;
}

/**
 * How many of the `answersLength` answers given in a quiz belong to finished
 * rounds. Only those are uploaded.
 */
export function finishedQuizAnswersLength(answersLength: number, questionsLength: number): number {
    return answersLength >= questionsLength
        ? questionsLength
        : answersLength - (answersLength % QUESTIONS_PER_ROUND);
}

export function getDefaultGameState(): IGameState {
    return {
        answeredTimestamp: null,
        current_answers_length: 0,
        firstShownTimestamp: null,
        pendingAnswers: [],
        pendingQuestionTypes: [],
        pendingSelectedAnswer: null,
        pendingSelectedQuestionType: null,
        selectedCategoryIndex: null,
    };
}

export function getQuizStateOrDefault(
    state: Map<string, IQuizState>,
    quizId?: string | null,
): IQuizState {
    const s = quizId == null ? null : state.get(quizId);
    if (s) {
        return s;
    }

    return getDefaultQuizState();
}

export function getDefaultQuizState(): IQuizState {
    return {
        answeredTimestamp: null,
        current_answers_length: 0,
        firstShownTimestamp: null,
        pendingAnswers: [],
    };
}

export function getOpponentAnswerIndexByPercentage(question: IQuestion): number {
    const stats = question.stats;
    let opponentAnswer = 0;
    let maxPercent = stats.correct_answer_percent;
    if (maxPercent < stats.wrong1_answer_percent) {
        opponentAnswer = 1;
        maxPercent = stats.wrong1_answer_percent;
    }
    if (maxPercent < stats.wrong2_answer_percent) {
        opponentAnswer = 2;
        maxPercent = stats.wrong2_answer_percent;
    }
    if (maxPercent < stats.wrong3_answer_percent) {
        opponentAnswer = 3;
    }
    return opponentAnswer;
}

export function immutableModifyAtPosition<T>(array: T[], index: number, fn: (old: T) => T): T[] {
    if (index < 0 || index >= array.length) {
        return array;
    }
    return [...array.slice(0, index), fn(array[index]), ...array.slice(index + 1)];
}

export function immutableReplaceAtPositionOrAppend<T>(array: T[], index: number, item: T): T[] {
    if (index < 0 || index >= array.length) {
        return [...array, item];
    }
    return [...array.slice(0, index), item, ...array.slice(index + 1)];
}
