// Decides the moves of bots in classic games. The backend does not play for
// them: the client of the human opponent submits their turns.

import { CATEGORIES_PER_ROUND } from '../consts';
import { GAME_ID_LIMIT } from '../utils/gameId';

import type { IMagGamePlayState } from './api-mag';

export interface IBotStrategy {
    /** Whether the bot aims to win this game. */
    shouldWin: boolean;
    /** How strongly the bot pursues that aim: the correct answers it may be off by. */
    bias: number;
}

/** A bot's turn in the form `magPlayRounds` takes it. */
export interface IBotTurn {
    /** Index of the category for the round the bot starts. */
    categoryIndex: number;
    /** All answers of the bot so far, including this turn. */
    answers: number[];
}

/** Returns a number in [0, 1), like `Math.random`. */
type Random = () => number;

const CORRECT_ANSWER = 0;

/**
 * Whether the bot wins is decided once per game. It is derived from the game id,
 * so it stays the same for every turn without having to be stored.
 */
export function botStrategy(gameId: number, playerWinChance: number, bias: number): IBotStrategy {
    return { shouldWin: gameId / GAME_ID_LIMIT >= playerWinChance, bias };
}

interface IScore {
    correct: number;
    answered: number;
}

function score(answersByRound: Map<number, number[]>): IScore {
    const answers = [...answersByRound.values()].flat();
    return {
        correct: answers.filter(answer => answer === CORRECT_ANSWER).length,
        answered: answers.length,
    };
}

/** How many of the next round's questions the bot should answer correctly. */
function correctAnswersForRound(
    player: IScore,
    bot: IScore,
    isLastRound: boolean,
    questionsPerRound: number,
    { shouldWin, bias }: IBotStrategy,
    random: Random,
): number {
    // Start with what ties the game. If the player has not answered this round
    // yet, estimate their result from their average so far.
    let target = player.correct - bot.correct;
    if (isLastRound && shouldWin) {
        target += questionsPerRound + 1;
    } else if (!isLastRound && bot.answered >= player.answered) {
        const average =
            player.answered > 0 ? (player.correct / player.answered) * questionsPerRound : bias;
        target += Math.floor(shouldWin ? Math.max(average, bias) : Math.min(average, bias));
    }

    // The aim can only just be reached: leave nothing to chance.
    if (shouldWin && target >= questionsPerRound) {
        return questionsPerRound;
    }
    if (!shouldWin && target <= -questionsPerRound) {
        return 0;
    }
    const shift = Math.round(random() * bias) * (shouldWin ? 1 : -1);
    return Math.min(Math.max(Math.max(target, 0) + shift, 0), questionsPerRound);
}

function shuffle(values: number[], random: Random): number[] {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        const value = result[i];
        result[i] = result[j];
        result[j] = value;
    }
    return result;
}

/**
 * Whether the bot has to play next: the player is a round ahead, or invited the
 * bot, which then starts the first round. `play` is the game from the bot's
 * point of view ("my" answers are the bot's).
 */
export function isBotTurn(play: IMagGamePlayState, botUserId: string): boolean {
    const firstRound = play.myAnswersByRound.size;
    const playerRounds = play.opponentAnswersByRound.size;
    if (
        play.roomFinished ||
        play.resignedByUserId != null ||
        play.declinedByUserId != null ||
        firstRound >= play.totalRounds
    ) {
        return false;
    }
    const opensGame =
        firstRound === 0 &&
        playerRounds === 0 &&
        play.chosenCategoryIdByRound.size === 0 &&
        play.invitedByUserId != null &&
        play.invitedByUserId !== botUserId;
    return playerRounds > firstRound || opensGame;
}

/**
 * Decide the bot's turn, given that {@link isBotTurn} holds for `play`. It
 * answers the round the player started and then starts the next one.
 */
export function botTurn(
    play: IMagGamePlayState,
    strategy: IBotStrategy,
    random: Random = Math.random,
): IBotTurn {
    const firstRound = play.myAnswersByRound.size;
    const playerRounds = play.opponentAnswersByRound.size;
    const player = score(play.opponentAnswersByRound);
    const bot = score(play.myAnswersByRound);
    const answers = [...play.myAnswersByRound.values()].flat();
    const lastRound = Math.min(playerRounds, play.totalRounds - 1);
    for (let round = firstRound; round <= lastRound; round++) {
        const correct = correctAnswersForRound(
            player,
            bot,
            round === play.totalRounds - 1,
            play.questionsPerRound,
            strategy,
            random,
        );
        const roundAnswers = Array.from({ length: play.questionsPerRound }, (_, i) =>
            i < correct ? CORRECT_ANSWER : 1 + Math.floor(random() * 3),
        );
        answers.push(...shuffle(roundAnswers, random));
        bot.correct += correct;
        bot.answered += play.questionsPerRound;
    }
    return { categoryIndex: Math.floor(random() * CATEGORIES_PER_ROUND), answers };
}
