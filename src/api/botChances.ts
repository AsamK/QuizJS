// Decides how good the player's chances are in a game against a bot: new players
// and players on a losing streak get easier games.

/** How a bot plays a group of games. */
export interface IBotChance {
    /** Share of games (0–1) the player is meant to win. */
    playerWinChance: number;
    /** See `IBotStrategy.bias`. */
    bias: number;
}

export interface IBotChanceGroup extends IBotChance {
    /** The number of games the group is for, or the length of the losing streak. */
    amount: number;
}

export interface IBotChances {
    /** The very first games of a player. */
    intro: IBotChanceGroup;
    /** The games after the intro games. */
    firstGames: IBotChanceGroup;
    /** The next bot game after `amount` games in a row without a win. */
    loseStreak: IBotChanceGroup;
    /** All other games. */
    regular: IBotChance;
}

/** A game of the player. Times are in ms since the epoch. */
export interface IPlayedGame {
    gameId: number;
    againstBot: boolean;
    createdAt: number;
    /** `null` while the game is running. */
    finishedAt: number | null;
    /** Whether the player won; a draw is no win. */
    won: boolean;
}

/** The number of bot games the player started before `game`. */
function earlierBotGames(games: IPlayedGame[], game: IPlayedGame): number {
    return games.filter(g => g.againstBot && g.createdAt < game.createdAt).length;
}

/**
 * Whether `game` can be one of the player's first games judging by the bot games
 * alone. If so, {@link botChance} needs to know the games against people.
 */
export function mayBeFirstGame(
    { intro, firstGames }: IBotChances,
    games: IPlayedGame[],
    game: IPlayedGame,
): boolean {
    return earlierBotGames(games, game) < intro.amount + firstGames.amount;
}

/**
 * The games in a row without a win when `game` was created. A bot game that was
 * made easier because of the streak starts the count again.
 */
function loseStreakBefore(games: IPlayedGame[], game: IPlayedGame, amount: number): number {
    const events = games
        .flatMap(g => [
            ...(g.againstBot ? [{ at: g.createdAt, won: null }] : []),
            ...(g.finishedAt == null ? [] : [{ at: g.finishedAt, won: g.won }]),
        ])
        .filter(event => event.at < game.createdAt)
        .sort((a, b) => a.at - b.at);
    let streak = 0;
    for (const { won } of events) {
        if (won == null) {
            streak = streak >= amount ? 0 : streak;
        } else {
            streak = won ? 0 : streak + 1;
        }
    }
    return streak;
}

/**
 * The chance that applies to `game`. It only depends on what happened before the
 * game was created, so it is the same for every turn without being stored.
 *
 * `games` are the known games. Old ones are missing there, so the number of
 * games finished against people (`humanGamesPlayed`, as of now) tells whether
 * the player is new.
 */
export function botChance(
    chances: IBotChances,
    games: IPlayedGame[],
    game: IPlayedGame,
    humanGamesPlayed: number,
): IBotChance {
    const { intro, firstGames, loseStreak, regular } = chances;
    const finishedSince = games.filter(
        g => !g.againstBot && g.finishedAt != null && g.finishedAt >= game.createdAt,
    ).length;
    const earlierGames =
        Math.max(humanGamesPlayed - finishedSince, 0) + earlierBotGames(games, game);
    if (earlierGames < intro.amount) {
        return intro;
    }
    if (earlierGames < intro.amount + firstGames.amount) {
        return firstGames;
    }
    if (
        loseStreak.amount > 0 &&
        loseStreakBefore(games, game, loseStreak.amount) >= loseStreak.amount
    ) {
        return loseStreak;
    }
    return regular;
}
