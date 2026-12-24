import { STORAGE_KEY_COOKIE, STORAGE_KEY_TEAM_REQUEST } from '../consts';
import { createMagFetch, QD_SERVER } from '../settings';
import { gameIdOfRoom } from '../utils/gameId';

import type { MagRandomOpponent, MagRawFetch } from './api-mag';
import {
    magAcceptClanInvite,
    magAcceptRoomInvite,
    magAddFriend,
    magApproveClanRequest,
    magAsList as asList,
    magAvatarParts,
    magReadPublicUserState,
    magReadUsers,
    magUpdateAvatarComponents,
    magAuthFromSessionUser,
    magCancelClanRequest,
    magClassicGameRooms,
    magCreateClan,
    magDeclineClanInvite,
    magDeclineRoomInvite,
    magDeleteClan,
    magDenyClanRequest,
    MagError,
    magFindUser,
    magForgotPassword,
    magGameResign,
    magGetClan,
    magGetClanInvites,
    magGetFriendStatistics,
    magGetPlayerStatistics,
    magGetQuiz,
    magGetFriends,
    magGetOwnClans,
    magGetQuizzes,
    magLoadCurrentRoom,
    magHandOverClan,
    magInviteFriendToGame,
    magInviteToClan,
    magIsBot,
    magJoinClanChat,
    magJoinOpenClan,
    magKickClanMember,
    magLeaveClan,
    magLeaveRoom,
    magLogin,
    magMarkThreadAsRead,
    magPlayRounds,
    magReadGamePlayState,
    magRefreshGames,
    magRefusesClanInvites,
    magWithdrawClanInvite,
    magRegister,
    magRemoveFriend,
    magRequestClanMembership,
    magRequestedClanId,
    magRoomPlayers,
    magStartChatThread,
    magSendChatMessage,
    magChatPartner,
    magUnreadMessages,
    magGetChatThread,
    magGetAllMyChatThreads,
    magSearchClans,
    magSetClanModerator,
    magStartRandomGame,
    magUpdateClan,
    magUpdateClanDictionary,
    magUpdateClanLastSeen,
    magUpdateUser,
    magUploadQuizAnswers,
} from './api-mag';
import type { IBotChance, IBotChanceGroup, IBotChances, IPlayedGame } from './botChances';
import { botChance, mayBeFirstGame } from './botChances';
import { botStrategy, botTurn, isBotTurn } from './botPlayer';
import { dueBotEvents } from './eventBots';
import type { IBotEvent } from './eventBots';
import { gameProgress, RANDOM_OPPONENT_NAME } from './gameProgress';
import { cachedSettings, loadSettings } from './gameSettings';
import type { IApiAvatarPart } from './IApiAvatarPart';
import type { IApiBooleanResult } from './IApiBooleanResult';
import type { IApiCategory } from './IApiCategory';
import type { IApiCoins } from './IApiCoins';
import { QuestionType } from './IApiGame';
import type { IApiGame } from './IApiGame';
import type { IApiGameResponse } from './IApiGameResponse';
import type { IApiGamesResponse } from './IApiGamesResponse';
import type { IApiGameStats } from './IApiGameStats';
import type { IApiMessage } from './IApiMessage';
import type { IApiOpponent } from './IApiOpponent';
import type { IApiPopup } from './IApiPopup';
import type { IApiQuestion } from './IApiQuestion';
import type { IApiQuiz, IApiQuizAnswer } from './IApiQuiz';
import type { IApiQuizQuestion } from './IApiQuizQuestion';
import type { IApiQuizResponse } from './IApiQuizResponse';
import type { IApiSendMessageResponse } from './IApiSendMessageResponse';
import type { IApiStats } from './IApiStats';
import type {
    IApiTeam,
    IApiTeamChatResponse,
    IApiTeamCrest,
    IApiTeamInvitesResponse,
    IApiTeamMember,
    IApiTeamMessage,
    IApiTeamRequest,
    IApiTeamRequestResponse,
    IApiTeamSearchResponse,
    IApiTeamSettings,
    IApiTeamSummary,
    IApiTeamResponse,
} from './IApiTeam';
import type { IApiUser } from './IApiUser';
import type { IApiUserSearchResponse } from './IApiUserSearchResponse';
import type {
    IMagAuth,
    IMagBotGameSettings,
    IMagBotsSettings,
    IMagChatThread,
    IMagChatThreadMessage,
    IMagClan,
    IMagClanDictionary,
    IMagClanMember,
    IMagClanPublicDictionary,
    IMagClanRequestRef,
    IMagClassicGameRoom,
    IMagGameCategory,
    IMagGameQuestion,
    IMagMultiplayerRefreshResponse,
    IMagMultiplayerRoom,
    IMagQuestion,
    IMagQuestionImage,
    IMagQuiz,
    IMagRoomParticipant,
    IMagSessionUser,
    IMagSettings,
    IMagSettingsProperties,
    IMagUser,
    MagBotAvatars,
} from './models';
import { boostDayStart, boostEntry, boostKey, boostTime } from './teamBoost';
import type { IsoDate } from './types';

// ---------------------------------------------------------------------------
// MAG/Davinci bridge
// ---------------------------------------------------------------------------
//
// The original feoquiz/davinci REST backend this module targeted has been sunset.
// Every function here now wraps the modern encrypted MAG backend (see api-mag.ts)
// while keeping the legacy return shapes, so the rest of the app (redux thunks,
// reducers, components) is unchanged.
//
// Auth is a MAG session (userId/session/locale). It is kept in-module and, so it
// survives a page reload, mirrored into the "cookie" that the thunks persist in
// localStorage (as JSON).

let magFetch: MagRawFetch | null = null;
function getMagFetch(): MagRawFetch {
    return (magFetch ??= createMagFetch());
}

/** Own-account profile shown on the Profile screen; only login/create return
 * the email (the server strips it from every lookup), so it is persisted in the
 * cookie to survive a reload. */
type SelfProfile = { name: string; email: string; avatarCode: string | null };

let currentAuth: IMagAuth | null = null;
let currentSelf: SelfProfile | undefined;

/** Serialize auth + own profile into the cookie string the thunks persist. */
function serializeCookie(auth: IMagAuth, self: SelfProfile): string {
    return JSON.stringify({ ...auth, self });
}

function getAuth(): IMagAuth {
    if (currentAuth) {
        return currentAuth;
    }
    const cookie = localStorage.getItem(STORAGE_KEY_COOKIE);
    if (cookie) {
        try {
            const parsed = JSON.parse(cookie) as IMagAuth & { self?: SelfProfile };
            currentAuth = {
                userId: parsed.userId,
                session: parsed.session,
                locale: parsed.locale,
            };
            // Older cookies hold only the auth (no `self`); the profile then
            // falls back to the participant recovery in buildOwnUser.
            if (parsed.self) {
                currentSelf = parsed.self;
            }
        } catch {
            /* not a MAG auth cookie */
        }
    }
    if (!currentAuth) {
        throw new Error('Not logged in');
    }
    return currentAuth;
}

// --- Bots --------------------------------------------------------------------

/** What is needed to show bots and to play for them. */
interface IBotConfig {
    avatars: MagBotAvatars;
    chances: IBotChances;
    events: IBotEvent[];
}

const REGULAR_BOT_CHANCE: IBotChance = { playerWinChance: 0.75, bias: 2 };

/** Used while the game settings are not available. */
const DEFAULT_BOT_CONFIG: IBotConfig = {
    avatars: {},
    chances: {
        intro: { ...REGULAR_BOT_CHANCE, amount: 0 },
        firstGames: { ...REGULAR_BOT_CHANCE, amount: 0 },
        loseStreak: { ...REGULAR_BOT_CHANCE, amount: 0 },
        regular: REGULAR_BOT_CHANCE,
    },
    events: [],
};

/** The `BotsSettings` to apply in order: the base ones, then their overrides for the locale. */
function botsSettingsForLocale(
    properties: IMagSettingsProperties,
    locale: string,
): IMagBotsSettings[] {
    const base = properties.BotsSettings;
    if (!base) {
        return [];
    }
    const overrides = (base.__overrides ?? [])
        .map(name => properties[name] as IMagBotsSettings | undefined)
        .filter(override => override != null)
        .filter(({ __filters: filters }) => {
            // Apply only overrides that depend on nothing but the locale.
            return (
                filters?.Locales != null &&
                Object.keys(filters).length === 1 &&
                filters.Locales.some(l => l.toLowerCase() === locale.toLowerCase())
            );
        });
    return [base, ...overrides];
}

/** Merges settings to apply in order; each may hold only some of the values. */
function mergeSettings(settings: (IMagBotGameSettings | undefined)[]): IMagBotGameSettings {
    return settings.reduce<IMagBotGameSettings>((merged, next) => ({ ...merged, ...next }), {});
}

/** The chances from the `BotsSettings` to apply in order, see {@link botsSettingsForLocale}. */
function mapBotChances(allSettings: IMagBotsSettings[]): IBotChances {
    const merged: IMagBotGameSettings = mergeSettings(allSettings);
    const regular: IBotChance = {
        playerWinChance: merged.PlayerWinChance ?? REGULAR_BOT_CHANCE.playerWinChance,
        bias: merged.BotBias ?? REGULAR_BOT_CHANCE.bias,
    };
    const group = (name: 'FtueGames' | 'FirstGames' | 'LoseStreak'): IBotChanceGroup => {
        const games: IMagBotGameSettings = mergeSettings(allSettings.map(s => s[name]));
        return {
            amount: games.Amount ?? 0,
            playerWinChance: games.PlayerWinChance ?? regular.playerWinChance,
            bias: games.BotBias ?? regular.bias,
        };
    };
    return {
        intro: group('FtueGames'),
        firstGames: group('FirstGames'),
        loseStreak: group('LoseStreak'),
        regular,
    };
}

function mapBotConfig({ properties }: IMagSettings, locale: string): IBotConfig {
    const avatars: MagBotAvatars = {};
    const allSettings = botsSettingsForLocale(properties, locale);
    for (const settings of allSettings) {
        for (const [botId, bot] of Object.entries(settings.Bots ?? {})) {
            const components = (bot.state ?? bot.State)?.CosmeticsPublicData?.AvatarData
                ?.Components;
            avatars[botId] = {
                avatarCode: bot.AvatarCode ?? avatars[botId]?.avatarCode ?? '',
                avatarParts: components?.length
                    ? components
                    : (avatars[botId]?.avatarParts ?? null),
            };
        }
    }
    const events = (properties.EventBotsSettings?.Events ?? [])
        .filter(event => event.Enabled)
        .map(event => ({
            eventId: event.EventId,
            botId: String(event.BotId),
            startsAt: Date.parse(event.StartDate),
            inviteBy: Date.parse(event.InviteTime),
            endsAt: Date.parse(event.EndDate),
        }));
    return { avatars, chances: mapBotChances(allSettings), events };
}

async function loadBotConfig(auth: IMagAuth): Promise<IBotConfig> {
    const settings = await loadSettings(getMagFetch(), auth.locale);
    return settings ? mapBotConfig(settings, auth.locale) : DEFAULT_BOT_CONFIG;
}

/** The bot config needed to show the given rooms. Loads nothing unless a bot takes part. */
async function loadBotConfigForRooms(
    auth: IMagAuth,
    rooms: IMagClassicGameRoom[],
): Promise<IBotConfig> {
    const hasBot = rooms.some(({ room, inviter }) =>
        [
            ...(inviter ? [inviter] : []),
            ...asList(room.participants),
            ...asList(room.participantHistory),
        ].some(magIsBot),
    );
    return hasBot ? loadBotConfig(auth) : DEFAULT_BOT_CONFIG;
}

// --- Conversion of the parsed engine state into legacy shapes --------------

function pct(count: number | undefined, total: number): number {
    return total > 0 ? Math.round(((count ?? 0) / total) * 100) : 0;
}

function mapStateQuestion(q: IMagGameQuestion, cat: IMagGameCategory): IApiQuestion {
    const s = q.statistics ?? {};
    const total =
        (s.correctCount ?? 0) + (s.wrong1Count ?? 0) + (s.wrong2Count ?? 0) + (s.wrong3Count ?? 0);
    const category: IApiCategory = { cat_id: cat.id, name: cat.name, color: cat.color };
    return {
        extra_explanation: { images: null, text: null, videos: null },
        cat_name: cat.name,
        q_id: q.id,
        timestamp: '',
        cat_id: cat.id,
        expires: null,
        category,
        answer_time: 20,
        stats: {
            correct_answer_ratio: (s.percentCorrect ?? 0) / 100,
            correct_answer_percent: s.percentCorrect ?? 0,
            wrong1_answer_percent: pct(s.wrong1Count, total),
            wrong2_answer_percent: pct(s.wrong2Count, total),
            wrong3_answer_percent: pct(s.wrong3Count, total),
        },
        question: q.question,
        wrong1: q.wrong1,
        wrong2: q.wrong2,
        wrong3: q.wrong3,
        correct: q.correct,
        image_url: q.image?.url_xhdpi ?? q.image?.url_hdpi,
    };
}

/**
 * The user id of the bot if the room's opponent is one and has to play next,
 * otherwise `null`. A room we left stays open and the backend still accepts
 * moves in it, so the bot only plays while we take part.
 */
function pendingBotId(
    room: IMagMultiplayerRoom,
    auth: IMagAuth,
    inviter?: IMagRoomParticipant,
): string | null {
    const { opponent } = magRoomPlayers(room, auth, inviter);
    const weTakePart =
        inviter == null && asList(room.participants).some(p => String(p.userId) === auth.userId);
    return opponent?.isBot &&
        weTakePart &&
        isBotTurn(magReadGamePlayState(room, opponent.userId), opponent.userId)
        ? opponent.userId
        : null;
}

/**
 * Reconstruct a legacy {@link IApiGame} from a MAG room. The per-round play
 * facts (chosen category, my/opponent answers, first mover, resignation) are
 * digested by {@link magReadGamePlayState}; here we rebuild the flat questions,
 * answers and category choices in round order and derive state/your_turn.
 */
function mapRoomToGame(
    room: IMagMultiplayerRoom,
    auth: IMagAuth,
    botAvatars: MagBotAvatars,
    inviter?: IMagRoomParticipant,
): IApiGame {
    const myUserId = auth.userId;
    const { opponent: opponentPlayer } = magRoomPlayers(room, auth, inviter, botAvatars);
    const opponent: IApiOpponent = {
        user_id: opponentPlayer?.userId ?? '',
        name: opponentPlayer?.name ?? RANDOM_OPPONENT_NAME,
        avatar_code: opponentPlayer?.avatarCode ?? '',
        avatar_parts: opponentPlayer?.avatarParts ?? null,
        rating: 0,
        n_approved_questions: 0,
    };

    // The engine state (categories, answers, who played what) is digested by the
    // MAG client; here we only translate it into the legacy shapes.
    const play = magReadGamePlayState(room, myUserId);
    const { state, gameOver, myMove, resignedBy, yourAnswers, opponentAnswers } = gameProgress(
        play,
        myUserId,
        opponentPlayer,
        inviter != null,
    );

    const questions: IApiQuestion[] = [];
    const catChoices: number[] = [];
    // The legacy `questions` array is a flat list holding *every* category of
    // *every* round (not just the chosen one), laid out as
    //   questions[round * QUESTIONS_PER_ROUND * CATEGORIES_PER_ROUND
    //             + categoryIndex * QUESTIONS_PER_ROUND + questionIndex].
    // The webapp derives the round count from questions.length / 9, so all three
    // categories of each round must be emitted or the board loses rounds.
    for (const round of play.rounds) {
        for (const category of round.categories) {
            for (const q of category.questions) {
                questions.push(mapStateQuestion(q, category));
            }
        }
        const chosenId = play.chosenCategoryIdByRound.get(round.roundIndex);
        if (chosenId != null) {
            const catIndex = round.categories.findIndex(c => c.id === chosenId);
            catChoices.push(catIndex === -1 ? 0 : catIndex);
        }
    }

    const roomUpdated = Number(room.lastUpdatedInUtc ?? room.createdInUtc ?? Date.now());
    // A reminder of the backend also updates the room, so while the game is running
    // the last action of a player counts.
    const lastUpdated = gameOver ? roomUpdated : (play.lastPlayerActionAt ?? roomUpdated);
    const elapsedMin = Math.max(0, Math.floor((Date.now() - lastUpdated) / 60_000));

    return {
        nounce: 0,
        game_id: gameIdOfRoom(room.id),
        your_question_types: yourAnswers.map(() => QuestionType.NORMAL),
        opponent_answers: opponentAnswers,
        your_answers: yourAnswers,
        opponent_question_types: opponentAnswers.map(() => QuestionType.NORMAL),
        cat_choices: catChoices,
        is_image_question_disabled: false,
        mutual: null,
        elapsed_min: elapsedMin,
        created_at: Number(room.createdInUtc ?? lastUpdated),
        messages: [],
        state,
        mode: 0,
        your_turn: !gameOver && myMove,
        turn_reminder_at: play.turnReminderAt,
        bot_turn: pendingBotId(room, auth, inviter) != null,
        give_up_player_id: null,
        you_gave_up: resignedBy != null && resignedBy === String(myUserId),
        questions,
        image_questions: [],
        opponent,
        rating_bonus: 0,
    };
}

const DEFAULT_COINS: IApiCoins = {
    n_coins_to_generate: 0,
    next_coin_generation: 0,
    n_coins: 0,
};

async function gameResponse(
    room: IMagMultiplayerRoom,
    auth: IMagAuth,
    inviter?: IMagRoomParticipant,
): Promise<IApiGameResponse> {
    const bots = await loadBotConfigForRooms(auth, [{ room, inviter }]);
    return {
        game: mapRoomToGame(room, auth, bots.avatars, inviter),
        coins: DEFAULT_COINS,
        popup: null,
    };
}

/**
 * Fetch the room for a legacy game id via a refresh. A received invite comes
 * back with its `inviter` (the invitee-first turn logic and the accept/decline
 * calls need it).
 */
async function findRoom(auth: IMagAuth, gameId: number): Promise<IMagClassicGameRoom> {
    return roomOfGame(await loadRooms(auth), gameId);
}

async function loadRooms(auth: IMagAuth): Promise<IMagClassicGameRoom[]> {
    return magClassicGameRooms(await magRefreshGames(getMagFetch(), auth));
}

function roomOfGame(rooms: IMagClassicGameRoom[], gameId: number): IMagClassicGameRoom {
    const found = rooms.find(g => gameIdOfRoom(g.room.id) === gameId);
    if (!found) {
        throw new Error(`Game ${gameId} not found`);
    }
    return found;
}

// --- Quiz mapping ----------------------------------------------------------

function magImageUrl(images: { resolution: string; url: string }[] | undefined): string {
    return images?.[0]?.url ?? '';
}

function uriByResolution(
    uri: { resolution: string; url: string }[] | undefined,
    res: string,
): string {
    return uri?.find(u => u.resolution === res)?.url ?? '';
}

/** Map a quiz question's `image` wrapper to the legacy per-dpi image shape. */
function mapQuizQuestionImage(
    image: IMagQuestionImage | null | undefined,
): IApiQuizQuestion['image'] {
    if (image == null) {
        return null;
    }
    const uri = image.uri;
    const hdpi = uriByResolution(uri, 'HDPI');
    const xhdpi = uriByResolution(uri, 'XDPI') || hdpi;
    const isTrue = (v: string | undefined): boolean => v === 'true';
    return {
        profilePic: isTrue(image.profilePic),
        profilepic: isTrue(image.profilePic),
        logotype: isTrue(image.logo),
        center: isTrue(image.center),
        tempDeleted: false,
        tempdeleted: false,
        copyright: image.credit ?? '',
        url_ldpi: uriByResolution(uri, 'LDPI'),
        url_mdpi: uriByResolution(uri, 'MDPI'),
        url_hdpi: hdpi,
        url_xhdpi: xhdpi,
    };
}

function mapQuizQuestion(q: IMagQuestion, index: number): IApiQuizQuestion {
    const s = q.questionStatistics;
    return {
        id: Number(q.id),
        question_type: 0,
        category: { cat_id: 0, name: '', color: '' },
        sort_order: index,
        stats: {
            correct_answer_ratio: Number(s?.correctAnswerRatio) || 0,
            correct_answer_percent: Number(s?.correctAnswerPercent) || 0,
            wrong1_answer_percent: Number(s?.wrong1AnswerPercent) || 0,
            wrong2_answer_percent: Number(s?.wrong2AnswerPercent) || 0,
            wrong3_answer_percent: Number(s?.wrong3AnswerPercent) || 0,
        },
        question: q.question,
        wrong1: q.wrong1,
        wrong2: q.wrong2,
        wrong3: q.wrong3,
        correct: q.correct,
        image: mapQuizQuestionImage(q.image),
    };
}

function mapMagQuiz(q: IMagQuiz): IApiQuiz {
    const cardUrl = magImageUrl(q.cardImage);
    return {
        quiz_id: q.quizId,
        name: q.name,
        color: q.color ?? '',
        card_image: {
            url_ldpi: cardUrl,
            url_mdpi: cardUrl,
            url_hdpi: cardUrl,
            url_xhdpi: cardUrl,
        },
        show_until: null,
        pub_daterange: {
            lower: q.publicationDateRange?.lower ?? '',
            upper: q.publicationDateRange?.upper ?? '',
            bounds: q.publicationDateRange?.bounds ?? '[)',
        },
        app_id: '',
        opponent_name: null,
        opponent_avatar: null,
        save_aggregated_stats: false,
        questions: (q.questions ?? []).map(mapQuizQuestion),
        quiz_sponsor: null,
        your_answers: {
            give_up: q.answers?.giveUp === 'true',
            answers: asList(q.answers?.answers).map(a => ({
                answer: Number(a.answer),
                timestamp: a.timestamp,
                time: Number(a.elapsedTime) || 0,
            })),
            finish_date: (q.answers?.finishDate ?? null) as IsoDate,
        },
        push_message: null,
        your_ranking: Number(q.ranking) || 0,
        n_players: Number(q.numberOfPlayers) || 0,
    };
}

function magUserToApiUser(u: IMagUser): IApiUser {
    return {
        avatar_code: u.avatarCode ?? null,
        avatar_parts: magAvatarParts(u.publicUserState),
        avatar: null,
        blocked: null,
        board_game_player: false,
        coins: null,
        device_tokens: null,
        email: u.email ?? '',
        enough_questions: true,
        facebook_id: null,
        friends: null,
        games: [],
        name: u.username ?? '',
        only_chat_with_friends: false,
        q_reviewer: 0,
        qc: false,
        quizzes: [],
        rating: Number(u.rating) || 0,
        show_gift: false,
        user_id: u.userId,
    };
}

function magUserToOpponent(u: IMagUser): IApiOpponent {
    return {
        user_id: u.userId,
        name: u.username ?? '',
        avatar_code: u.avatarCode ?? '',
        avatar_parts: magAvatarParts(u.publicUserState),
        rating: Number(u.rating) || 0,
        n_approved_questions: 0,
    };
}

/**
 * Map one chat-thread message to the legacy shape. The thread has no per-message
 * id, so synthesise a stable one from sender+timestamp (the reducer dedupes by
 * it); `to` is the other member of the 1:1 thread.
 */
function mapThreadMessage(m: IMagChatThreadMessage, members: string[]): IApiMessage {
    const from = String(m.senderUserId);
    const to = members.find(id => id !== from) ?? '';
    const ts = Number(m.timeStamp);
    return {
        text: m.message,
        created_at: Number.isFinite(ts) ? new Date(ts).toISOString() : '',
        from: Number(from),
        to: Number(to),
        id: `${from}_${m.timeStamp}`,
    };
}

function threadMessages(thread: IMagChatThread): IApiMessage[] {
    const members = asList(thread.members).map(String);
    return asList(thread.messages).map(m => mapThreadMessage(m, members));
}

/** The id of the (most recently used) 1:1 chat thread with a user, if there is one. */
async function findChatThreadId(auth: IMagAuth, userId: string): Promise<string | undefined> {
    const { chatThreadsStripped } = await magGetAllMyChatThreads(getMagFetch(), auth);
    return asList(chatThreadsStripped)
        .filter(thread => magChatPartner(thread, auth.userId) === String(userId))
        .sort((a, b) => Number(b.lastUpdated ?? 0) - Number(a.lastUpdated ?? 0))
        .at(0)?.chatThreadId;
}

/**
 * Load the chat history with one opponent. Chat is a per-opponent 1:1 thread
 * (not per room). No thread yet means no messages. The chat is shown once loaded,
 * so unseen messages are marked as read.
 */
async function loadChatWith(auth: IMagAuth, opponentUserId: string): Promise<IApiMessage[]> {
    const threadId = await findChatThreadId(auth, opponentUserId);
    if (threadId == null) {
        return [];
    }
    const thread = await magGetChatThread(getMagFetch(), auth, threadId);
    markReadIfUnread(auth, thread);
    return threadMessages(thread);
}

/** Mark a loaded chat as read if it has unseen messages. */
function markReadIfUnread(auth: IMagAuth, thread: IMagChatThread): void {
    if (magUnreadMessages(thread, auth.userId).length > 0) {
        void magMarkThreadAsRead(getMagFetch(), auth, thread.chatThreadId).catch(() => {
            /* only the read marker; the chat is loaded */
        });
    }
}

/**
 * The own account as a legacy {@link IApiUser}, without games, quizzes or
 * friends (those are loaded separately). The session user lacks the composed
 * avatar; it comes from our public profile. Without a persisted own profile
 * (older cookies) name and avatar code are recovered from our player entry in
 * a room.
 */
async function buildOwnUser(
    auth: IMagAuth,
    self: SelfProfile | undefined,
    withAvatarParts: boolean,
): Promise<IApiUser> {
    const [ownAvatarParts, mine] = await Promise.all([
        withAvatarParts
            ? magReadPublicUserState(getMagFetch(), auth).then(magAvatarParts, () => null)
            : null,
        self
            ? undefined
            : magRefreshGames(getMagFetch(), auth).then(refresh =>
                  magClassicGameRooms(refresh)
                      .map(({ room }) => magRoomPlayers(room, auth).me)
                      .find(player => player != null),
              ),
    ]);
    const me =
        self ??
        (mine
            ? { name: mine.name, email: '', avatarCode: mine.avatarCode || null }
            : { name: 'Spieler', email: '', avatarCode: null });
    return {
        avatar_code: me.avatarCode,
        avatar_parts: ownAvatarParts ?? mine?.avatarParts ?? null,
        avatar: null,
        blocked: null,
        board_game_player: false,
        coins: null,
        device_tokens: null,
        email: me.email,
        enough_questions: true,
        facebook_id: null,
        friends: null,
        games: [],
        name: me.name,
        only_chat_with_friends: false,
        q_reviewer: 0,
        qc: false,
        quizzes: [],
        rating: null,
        show_gift: false,
        user_id: auth.userId,
    };
}

async function mapRefreshToGames(
    refresh: IMagMultiplayerRefreshResponse,
    auth: IMagAuth,
): Promise<IApiGame[]> {
    const rooms = magClassicGameRooms(refresh);
    const bots = await loadBotConfigForRooms(auth, rooms);
    // Received invites keep their inviter, so the invitee is shown as first mover.
    return rooms.map(({ room, inviter }) => mapRoomToGame(room, auth, bots.avatars, inviter));
}

/**
 * Turn a thrown backend error into a legacy popup so the UI shows the server's
 * own message (e.g. "login failed") instead of a generic failure. A {@link
 * MagError} carries the decoded `description`/`message`; anything else is a real
 * transport problem. `skip: true` tells the thunk the popup was fully handled.
 */
function magErrorToPopup(error: unknown, title: string): IApiPopup {
    const message =
        error instanceof MagError
            ? error.message || 'Unbekannter Fehler.'
            : 'Fehler bei der Verbindung zum Server.';
    return { popup_title: title, popup_mess: message, skip: true };
}

export async function apiLogin(
    userName: string,
    password: string,
): Promise<IApiPopup | { cookie: string; body: { user: IApiUser } }> {
    let sessionUser: IMagSessionUser;
    try {
        sessionUser = await magLogin(getMagFetch(), userName, password, QD_SERVER.locale);
    } catch (e) {
        return magErrorToPopup(e, 'Anmeldung fehlgeschlagen');
    }
    currentAuth = magAuthFromSessionUser(sessionUser);
    currentSelf = {
        name: sessionUser.username ?? '',
        email: sessionUser.email ?? '',
        avatarCode: sessionUser.avatarCode ?? null,
    };
    // Only the own account: each screen loads the rest it shows. The avatar parts
    // are loaded with the start screen's user refresh.
    const body = { user: await buildOwnUser(currentAuth, currentSelf, false) };
    // The cookie carries the MAG auth plus the own profile (incl. email, which no
    // other endpoint returns); the thunks persist it in localStorage and
    // getAuth() restores both after a reload.
    return { cookie: serializeCookie(currentAuth, currentSelf), body };
}

export async function apiCreateUser(
    userName: string,
    email: string,
    password: string,
): Promise<IApiPopup | { cookie: string; body: { user: IApiUser } }> {
    let sessionUser: IMagSessionUser;
    try {
        sessionUser = await magRegister(
            getMagFetch(),
            userName,
            password,
            email,
            '',
            QD_SERVER.locale,
        );
    } catch (e) {
        return magErrorToPopup(e, 'Konto konnte nicht erstellt werden');
    }
    currentAuth = magAuthFromSessionUser(sessionUser);
    currentSelf = {
        name: sessionUser.username ?? '',
        email: sessionUser.email ?? '',
        avatarCode: sessionUser.avatarCode ?? null,
    };
    const body = { user: await buildOwnUser(currentAuth, currentSelf, false) };
    return { cookie: serializeCookie(currentAuth, currentSelf), body };
}

/**
 * Request a password reset email (`forgotPassword`). Always
 * resolves to a popup the UI shows: the server's message on failure, or a
 * neutral confirmation on success (we do not reveal whether the email exists).
 */
export async function apiForgotPassword(email: string): Promise<IApiPopup> {
    try {
        await magForgotPassword(getMagFetch(), email, QD_SERVER.locale);
    } catch (e) {
        return magErrorToPopup(e, 'Passwort zurücksetzen fehlgeschlagen');
    }
    return {
        popup_title: 'Passwort zurücksetzen',
        popup_mess:
            'Falls ein Konto mit dieser E-Mail existiert, haben wir dir eine E-Mail zum ' +
            'Zurücksetzen des Passworts geschickt. Folge den Anweisungen darin.',
        skip: true,
    };
}

/** The account fields to change; a missing one stays as it is. */
export interface IApiUserUpdate {
    name?: string;
    email?: string;
    password?: string;
}

export async function apiUpdateUser({
    name,
    email,
    password,
}: IApiUserUpdate): Promise<{ cookie: string; body: { user: IApiUser } }> {
    const auth = getAuth();
    const { apiUser } = await magUpdateUser(getMagFetch(), auth, {
        ...(name == null ? {} : { username: name }),
        ...(email == null ? {} : { email }),
        ...(password == null ? {} : { password }),
    });
    const user = magUserToApiUser(apiUser);
    // Keep the persisted own profile current; the response may lack the email.
    currentSelf = {
        name: user.name || name || currentSelf?.name || '',
        email: user.email || email || currentSelf?.email || '',
        avatarCode: user.avatar_code ?? currentSelf?.avatarCode ?? null,
    };
    return {
        cookie: serializeCookie(auth, currentSelf),
        body: { user: { ...user, name: currentSelf.name, email: currentSelf.email } },
    };
}

/**
 * Set the own composed avatar; an empty list removes it (the avatar code is
 * shown again). Resolves to the stored avatar.
 */
export async function apiUpdateAvatarParts(
    parts: IApiAvatarPart[],
): Promise<{ avatar_parts: IApiAvatarPart[] | null }> {
    return {
        avatar_parts: await magUpdateAvatarComponents(getMagFetch(), getAuth(), parts),
    };
}

/** The own account (name, email, avatar), without games, quizzes or friends. */
export async function apiRequestUser(): Promise<{ user: IApiUser }> {
    // getAuth() also restores the persisted own profile (incl. email) into
    // currentSelf; pass it so a reload keeps the Profile screen populated.
    const auth = getAuth();
    return { user: await buildOwnUser(auth, currentSelf, true) };
}

/** All games of the own account, without chat messages. */
export async function apiRequestGameList(): Promise<IApiGamesResponse> {
    const auth = getAuth();
    const refresh = await magRefreshGames(getMagFetch(), auth);
    return { games: await mapRefreshToGames(refresh, auth), coins: DEFAULT_COINS };
}

/** Only the given games, without chat messages. */
export async function apiRequestGames(gameIds: number[]): Promise<IApiGamesResponse> {
    const auth = getAuth();
    const refresh = await magRefreshGames(getMagFetch(), auth);
    const ids = new Set(gameIds);
    // Use the same mapping as the full game list so received invites keep their
    // inviter context (invitee-first turn logic) and the room/invite duplicate is
    // de-duped; re-mapping `rooms` alone dropped the invite context and wrongly
    // flipped the invitee's `your_turn` to false on refresh (play button disabled).
    const allGames = await mapRefreshToGames(refresh, auth);
    const games = allGames.filter(game => ids.has(game.game_id));
    return { games, coins: DEFAULT_COINS };
}

/** A game as the engine has it, for when the game list is outdated. */
export async function apiRequestCurrentGame(gameId: number): Promise<IApiGamesResponse> {
    const auth = getAuth();
    const { room } = await findRoom(auth, gameId);
    const res = await magLoadCurrentRoom(getMagFetch(), auth, room.id);
    const { game, coins } = await gameResponse(res.room, auth);
    return { games: [game], coins };
}

export async function apiRequestQuizzes(
    onlyActiveQuizzes = false,
): Promise<{ quizzes: IApiQuiz[] }> {
    const res = await magGetQuizzes(getMagFetch(), getAuth(), onlyActiveQuizzes);
    return { quizzes: asList(res.apiQuizzes).map(mapMagQuiz) };
}

export async function apiRequestFriends(): Promise<{ friends: IApiUser[] }> {
    const res = await magGetFriends(getMagFetch(), getAuth());
    return { friends: asList(res?.apiUserList).map(magUserToApiUser) };
}

async function readUser(auth: IMagAuth, userId: string): Promise<IMagUser | undefined> {
    const res = await magReadUsers(getMagFetch(), auth, [userId]);
    return asList(res?.apiUserList).at(0);
}

/** Any user, friend or not; `user` is `null` if there is none with this id. */
export async function apiRequestUserProfile(userId: string): Promise<{ user: IApiUser | null }> {
    const user = await readUser(getAuth(), userId);
    return { user: user ? magUserToApiUser(user) : null };
}

/** The chat history with one opponent (chat is per opponent, not per game). */
export async function apiRequestChatMessages(
    opponentUserId: string,
): Promise<IApiSendMessageResponse> {
    return { m: await loadChatWith(getAuth(), opponentUserId) };
}

export async function apiCreateGame(
    opponentId: string,
    _mode = 0,
    _wasRecommended = 0,
): Promise<IApiGameResponse> {
    const auth = getAuth();
    const res = await magInviteFriendToGame(getMagFetch(), auth, opponentId);
    return gameResponse(res.room, auth);
}

/** Who a random game is matched against: a random human or a bot. */
export type RandomOpponent = MagRandomOpponent;

export async function apiCreateRandomGame(
    opponent: RandomOpponent = 'human',
): Promise<IApiGameResponse | IApiPopup> {
    const auth = getAuth();
    const res = await magStartRandomGame(getMagFetch(), auth, opponent);
    const room = asList(res.updatedRooms)[0];
    if (room) {
        return gameResponse(room, auth);
    }
    // No room (matchmaking still running or failed): tell the user instead.
    return {
        popup_title: 'Kein Gegner gefunden',
        popup_mess:
            res.status === 'failed'
                ? 'Die Gegnersuche ist fehlgeschlagen. Bitte versuche es erneut.'
                : 'Gerade wurde kein Gegner gefunden. Bitte versuche es gleich noch einmal.',
        skip: true,
    };
}

export async function apiDeclineGame(gameId: number): Promise<IApiBooleanResult> {
    const auth = getAuth();
    const { room, inviter } = await findRoom(auth, gameId);
    if (inviter?.userId == null) {
        throw new Error(`Game ${gameId} is not a pending invite`);
    }
    await magDeclineRoomInvite(getMagFetch(), auth, room.id, inviter.userId);
    return { t: true };
}

export async function apiGiveUpGame(gameId: number): Promise<IApiGameResponse> {
    const auth = getAuth();
    const { room } = await findRoom(auth, gameId);
    // A game where no round has been played is still a pending invite, not an
    // ongoing engine game: nobody is an engine participant yet, so a `resign`
    // command is rejected ("participantId not present in room"). Leave the room
    // to withdraw/abandon it instead. Only a started game can be resigned.
    const play = magReadGamePlayState(room, auth.userId);
    const started = play.myAnswersByRound.size > 0 || play.opponentAnswersByRound.size > 0;
    const res = started
        ? await magGameResign(getMagFetch(), auth, room.id)
        : await magLeaveRoom(getMagFetch(), auth, room.id);
    return gameResponse(res.room, auth);
}

/** Send a chat message to a user (chat is per user, not per game). */
export async function apiSendMessage(
    userId: string,
    text: string,
): Promise<IApiSendMessageResponse> {
    const auth = getAuth();
    // Only posting to the existing thread notifies the other user; the first message
    // creates it. Both return the whole history, which the reducer dedupes by id.
    const threadId = await findChatThreadId(auth, userId);
    const thread =
        threadId == null
            ? await magStartChatThread(getMagFetch(), auth, [userId], text)
            : await magSendChatMessage(getMagFetch(), auth, threadId, text);
    return { m: threadMessages(thread) };
}

/** Update the own last activity in the team if the last update is older than this. */
const TEAM_LAST_SEEN_INTERVAL_MS = 24 * 60 * 60 * 1000;
const TEAM_FORMER_MEMBER_NAME_SUFFIX = '_Username';

function parseJsonObject<T extends object>(json: string | undefined): Partial<T> {
    try {
        return (JSON.parse(json || '{}') as T | null) ?? {};
    } catch {
        return {};
    }
}

function clanMemberToApiUser(member: IMagClanMember): IApiUser {
    return {
        ...magUserToApiUser({
            userId: member.userId,
            username: member.qdUsername ?? '',
            avatarCode: member.avatarCode,
            rating: '',
            score: '',
            publicUserState: member.publicClientReadWriteState ?? null,
        }),
        rating: null,
    };
}

function mapClanMember(member: IMagClanMember): IApiTeamMember {
    return {
        user: clanMemberToApiUser(member),
        joined_at: Number(member.joinedClanUtcMs),
        last_active_at: Number(member.lastActiveUtcMs),
    };
}

function teamMessage(from: string, timestamp: string, text: string): IApiTeamMessage {
    return {
        id: `${from}_${timestamp}`,
        from,
        text,
        created_at: new Date(Number(timestamp)).toISOString(),
    };
}

function clanChatThreadId(clan: IMagClan): string | null {
    const { __standardChatThreadId: id } = parseJsonObject<IMagClanDictionary>(clan.clanDictionary);
    return id == null ? null : String(id);
}

function mapClanCrest(crest: IMagClanPublicDictionary['Crest']): IApiTeamCrest | null {
    return crest?.iconId ? { icon: crest.iconId, color: crest.colorId ?? '' } : null;
}

function mapClanSummary(clan: IMagClan): IApiTeamSummary {
    const { Crest: crest, Motto: motto } = parseJsonObject<IMagClanPublicDictionary>(
        clan.publicDictionary,
    );
    return {
        team_id: clan.clanId,
        name: clan.name,
        motto: motto ?? null,
        crest: mapClanCrest(crest),
        is_open: clan.open === 'true',
        member_count: Number(clan.memberCount),
        max_members: Number(clan.maxMembers),
    };
}

function mapClan(clan: IMagClan): IApiTeam {
    const dictionary = parseJsonObject<IMagClanDictionary>(clan.clanDictionary);
    return {
        ...mapClanSummary(clan),
        captain_id: clan.leader,
        moderator_ids: asList(clan.moderators).map(String),
        members: asList(clan.members).map(mapClanMember),
        former_member_names: Object.fromEntries(
            Object.entries(dictionary)
                .filter(([key]) => key.endsWith(TEAM_FORMER_MEMBER_NAME_SUFFIX))
                .map(([key, name]) => [
                    key.slice(0, -TEAM_FORMER_MEMBER_NAME_SUFFIX.length),
                    String(name),
                ]),
        ),
        chat_thread_id: clanChatThreadId(clan),
        events: asList(clan.chat?.messages).map(event =>
            teamMessage(event.senderUserId, event.timestamp, event.message),
        ),
        requests: asList(clan.nonMemberActionList).map(({ type, argument, requester }) => ({
            user: clanMemberToApiUser(requester),
            type,
            argument: argument ?? '',
        })),
    };
}

/** The own team. Also keeps the user active in it. */
export async function apiRequestTeam(): Promise<IApiTeamResponse> {
    const auth = getAuth();
    const clan = (await magGetOwnClans(getMagFetch(), auth)).at(0);
    if (clan == null) {
        return { team: null };
    }
    const self = asList(clan.members).find(member => member.userId === String(auth.userId));
    if (self && Date.now() - Number(self.lastActiveUtcMs) > TEAM_LAST_SEEN_INTERVAL_MS) {
        void magUpdateClanLastSeen(getMagFetch(), auth, clan.clanId).catch(() => {
            /* tried again the next time the team is loaded */
        });
    }
    return { team: mapClan(clan) };
}

const TEAM_ERROR_TITLE = 'Team';

function teamPopup(message: string): IApiPopup {
    return { popup_title: TEAM_ERROR_TITLE, popup_mess: message, skip: true };
}

/** Texts for refused team changes, by what the backend's error contains. */
const TEAM_ERRORS: [string, string][] = [
    ['Invite not found', 'Die Einladung ist nicht mehr gültig.'],
    ['Clan not found', 'Das Team gibt es nicht mehr.'],
    ['already a member of a another clan', 'Du bist schon in einem Team.'],
    ['clan_name_already_exist', 'Ein Team mit diesem Namen gibt es schon.'],
    ['clan_name_contain_emojis', 'Der Name darf keine Emojis enthalten.'],
    ['Forbidden name', 'Dieser Name ist nicht erlaubt.'],
    ['already a member of the clan', 'Der Spieler ist schon im Team.'],
    [
        'MembershipRequestApprove',
        'Der Spieler kann nicht aufgenommen werden. Vielleicht ist er inzwischen in einem anderen Team oder das Team ist voll.',
    ],
    [
        'MembershipJoinOpenClan',
        'Du kannst diesem Team nicht beitreten. Vielleicht ist es inzwischen voll oder privat.',
    ],
    ['permission_denied', 'Du darfst das in diesem Team nicht (mehr).'],
];

/** Run a change of a team; a refusal becomes a popup that says why. */
async function teamChange<T>(change: () => Promise<T>): Promise<T | IApiPopup> {
    try {
        return await change();
    } catch (error) {
        console.warn('Could not change the team', error);
        if (!(error instanceof MagError)) {
            return teamPopup('Fehler bei der Verbindung zum Server.');
        }
        const known = TEAM_ERRORS.find(([text]) => error.responseText.includes(text));
        return teamPopup(
            known?.[1] ?? 'Das hat nicht geklappt. Bitte versuche es später noch einmal.',
        );
    }
}

const CAPTAIN_CANT_LEAVE = 'Als Kapitän musst du die Rolle erst an ein anderes Mitglied übergeben.';

/** Whether the user leads a team with other members, which they can't just leave. */
function isCaptainOfOthers(auth: IMagAuth, clan: IMagClan): boolean {
    return clan.leader === String(auth.userId) && asList(clan.members).length > 1;
}

/** Leave a team. If nobody else is in it, it is deleted. */
async function leaveClan(auth: IMagAuth, clan: IMagClan): Promise<void> {
    const hasChat = clanChatThreadId(clan) != null;
    const leave = clan.leader === String(auth.userId) ? magDeleteClan : magLeaveClan;
    await leave(getMagFetch(), auth, clan.clanId, hasChat);
}

/** The invites the user received, and those to their own team. */
export async function apiRequestTeamInvites(): Promise<IApiTeamInvitesResponse> {
    const invites = await magGetClanInvites(getMagFetch(), getAuth());
    return {
        invites: invites
            .map(({ clan, inviter, invitee, expiresAt }) => ({
                team_id: clan.clanId,
                team_name: clan.name,
                crest: mapClanCrest(
                    parseJsonObject<IMagClanPublicDictionary>(clan.publicDictionary).Crest,
                ),
                member_count: Number(clan.memberCount),
                max_members: Number(clan.maxMembers),
                inviter_id: inviter.userId,
                inviter_name: inviter.qdUsername ?? null,
                invitee: clanMemberToApiUser(invitee),
                expires_at: Number(expiresAt),
            }))
            .filter(invite => invite.expires_at > Date.now()),
    };
}

/** Decline the invites to a team, which can come from several of its members. */
export async function apiDeclineTeamInvite(
    teamId: string,
    inviterIds: string[],
): Promise<IApiBooleanResult | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        await Promise.all(
            inviterIds.map(id => magDeclineClanInvite(getMagFetch(), auth, teamId, id)),
        );
        return { t: true };
    });
}

/**
 * Join a team by the invites to it and leave the current one. `currentTeamId` is the
 * team the user agreed to leave, or `null` if they are in none as far as they know.
 */
export async function apiAcceptTeamInvite(
    teamId: string,
    [inviterId, ...otherInviterIds]: string[],
    currentTeamId: string | null,
): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        const oldClans = (await magGetOwnClans(getMagFetch(), auth)).filter(
            clan => clan.clanId !== teamId,
        );
        if (oldClans.some(clan => clan.clanId !== currentTeamId)) {
            return teamPopup('Du bist inzwischen in einem anderen Team.');
        }
        if (oldClans.some(clan => isCaptainOfOthers(auth, clan))) {
            return teamPopup(CAPTAIN_CANT_LEAVE);
        }
        await withdrawRequestTo(auth, teamId);
        // Join first: if the invite is no longer valid, the user keeps their team.
        const joined = await magAcceptClanInvite(getMagFetch(), auth, teamId, inviterId);
        for (const clan of oldClans) {
            try {
                await leaveClan(auth, clan);
            } catch (error) {
                console.warn('Could not leave the old team', error);
                return {
                    team: mapClan(clan),
                    popup: teamPopup(
                        `Du bist jetzt in „${joined.name}“, konntest „${clan.name}“ aber nicht verlassen. Bitte verlasse es noch von Hand.`,
                    ),
                };
            }
        }
        // Joining leaves these behind.
        await Promise.allSettled(
            otherInviterIds.map(id => magDeclineClanInvite(getMagFetch(), auth, teamId, id)),
        );
        cleanUpRequests(auth);
        return { team: mapClan(joined) };
    });
}

/** Leave the team, or delete it if nobody else is in it. */
export async function apiLeaveTeam(teamId: string): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        const clans = await magGetOwnClans(getMagFetch(), auth);
        const clan = clans.find(c => c.clanId === teamId);
        if (clan) {
            if (isCaptainOfOthers(auth, clan)) {
                return teamPopup(CAPTAIN_CANT_LEAVE);
            }
            await leaveClan(auth, clan);
        }
        const other = clans.find(c => c.clanId !== teamId);
        return { team: other ? mapClan(other) : null };
    });
}

/** Teams by name or id; some random ones that can be joined for an empty text. */
export async function apiSearchTeams(text: string): Promise<IApiTeamSearchResponse> {
    const auth = getAuth();
    const [byId, byName] = await Promise.all([
        /^\d+$/.test(text) ? magGetClan(getMagFetch(), auth, text).catch(() => null) : null,
        magSearchClans(getMagFetch(), auth, text),
    ]);
    // The backend doesn't put the best match first.
    const rank = ({ clanId, name }: IMagClan): number => {
        if (clanId === byId?.clanId) {
            return 0;
        }
        return name.toLowerCase() === text.toLowerCase() ? 1 : 2;
    };
    const clans = byId ? [byId, ...byName.filter(c => c.clanId !== byId.clanId)] : byName;
    return { teams: clans.sort((a, b) => rank(a) - rank(b)).map(mapClanSummary) };
}

/** The own user's open request in a team, to withdraw it. */
function findOwnRequest(auth: IMagAuth, clan: IMagClan): IMagClanRequestRef | undefined {
    return asList(clan.nonMemberActionList)
        .filter(({ requester }) => requester.userId === String(auth.userId))
        .map(({ type, argument }) => ({
            type,
            requestee: Number(auth.userId),
            argument: argument ?? '',
        }))
        .at(0);
}

/**
 * The teams with an open request of the own user. The backend has no list of them: we
 * know of the last one from here and of the one in the public profile, if another client
 * made one.
 */
async function loadRequestedClans(auth: IMagAuth): Promise<IMagClan[]> {
    const profile = await magReadPublicUserState(getMagFetch(), auth).catch(() => null);
    const ids = new Set(
        [localStorage.getItem(STORAGE_KEY_TEAM_REQUEST), magRequestedClanId(profile)].filter(
            id => id != null,
        ),
    );
    const clans = await Promise.all(
        // A deleted team has no request any more.
        [...ids].map(id => magGetClan(getMagFetch(), auth, id).catch(() => null)),
    );
    return clans.filter(clan => clan != null).filter(clan => findOwnRequest(auth, clan));
}

/** Withdraw the open requests, which would be left behind after joining another team. */
async function withdrawRequests(auth: IMagAuth): Promise<void> {
    for (const clan of await loadRequestedClans(auth)) {
        const request = findOwnRequest(auth, clan);
        if (request) {
            await magCancelClanRequest(getMagFetch(), auth, clan.clanId, request);
        }
    }
    localStorage.removeItem(STORAGE_KEY_TEAM_REQUEST);
}

/**
 * Withdraw the request to a team the user is about to join in another way. Joining leaves
 * it behind, and members may not withdraw it any more.
 */
async function withdrawRequestTo(auth: IMagAuth, teamId: string): Promise<void> {
    try {
        const request = findOwnRequest(auth, await magGetClan(getMagFetch(), auth, teamId));
        if (request) {
            await magCancelClanRequest(getMagFetch(), auth, teamId, request);
        }
    } catch (error) {
        // It is no reason not to join.
        console.warn('Could not withdraw the request to join the team', error);
    }
}

/** {@link withdrawRequests} in the background, after the user joined a team. */
function cleanUpRequests(auth: IMagAuth): void {
    withdrawRequests(auth).catch((error: unknown) => {
        console.warn('Could not withdraw the request to join another team', error);
    });
}

/** The team the user asked to join, if there is no answer yet. */
export async function apiRequestTeamRequest(): Promise<IApiTeamRequestResponse> {
    const clan = (await loadRequestedClans(getAuth())).at(0);
    return { request: clan ? mapClanSummary(clan) : null };
}

/** Remove all invites of the own user to a team. */
async function declineInvitesTo(auth: IMagAuth, teamId: string): Promise<void> {
    const invites = await magGetClanInvites(getMagFetch(), auth);
    await Promise.all(
        invites
            .filter(i => i.clan.clanId === teamId && i.invitee.userId === String(auth.userId))
            .map(i => magDeclineClanInvite(getMagFetch(), auth, teamId, i.inviter.userId)),
    );
}

/** Join a team that is open to everybody. Only for users without a team. */
export async function apiJoinTeam(teamId: string): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        await withdrawRequestTo(auth, teamId);
        const team = mapClan(await magJoinOpenClan(getMagFetch(), auth, teamId));
        cleanUpRequests(auth);
        // Joining leaves these behind.
        await declineInvitesTo(auth, teamId).catch((error: unknown) => {
            console.warn('Could not remove the invites to the joined team', error);
        });
        return { team };
    });
}

/** Ask to join a team. An earlier request to another team is withdrawn. */
export async function apiRequestToJoinTeam(
    teamId: string,
): Promise<IApiTeamRequestResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        // The backend would take the request, but it could never be accepted.
        if ((await magGetOwnClans(getMagFetch(), auth)).length > 0) {
            return teamPopup('Du bist schon in einem Team.');
        }
        await withdrawRequests(auth);
        const clan = await magRequestClanMembership(getMagFetch(), auth, teamId);
        localStorage.setItem(STORAGE_KEY_TEAM_REQUEST, teamId);
        return { request: mapClanSummary(clan) };
    });
}

/** Withdraw the request to join a team. */
export async function apiCancelTeamRequest(): Promise<IApiTeamRequestResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        await withdrawRequests(auth);
        return { request: null };
    });
}

/** Create a team; the own user becomes its captain. */
export async function apiCreateTeam({
    name,
    motto,
    crest,
    is_open,
}: IApiTeamSettings): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        const clan = await magCreateClan(getMagFetch(), auth, name, {
            publicDictionary: {
                Language: auth.locale,
                ...(motto && { Motto: motto }),
                ...(crest && { Crest: { iconId: crest.icon, colorId: crest.color } }),
            },
            open: is_open,
        });
        cleanUpRequests(auth);
        return { team: mapClan(clan) };
    });
}

/** Change the given settings of the own team; the others stay as they are. */
export async function apiUpdateTeam(
    teamId: string,
    { name, motto, crest, is_open }: Partial<IApiTeamSettings>,
): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    const publicDictionary: IMagClanPublicDictionary = {
        ...(motto && { Motto: motto }),
        ...(crest && { Crest: { iconId: crest.icon, colorId: crest.color } }),
    };
    return teamChange(async () => ({
        team: mapClan(
            await magUpdateClan(getMagFetch(), auth, teamId, {
                name,
                publicDictionary:
                    Object.keys(publicDictionary).length > 0 ? publicDictionary : undefined,
                open: is_open,
            }),
        ),
    }));
}

/** Make another member the captain of the own team. */
export async function apiHandOverTeam(
    teamId: string,
    userId: string,
): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => ({
        team: mapClan(await magHandOverClan(getMagFetch(), auth, teamId, userId)),
    }));
}

/** Make a member of the own team a moderator, or an ordinary member again. */
export async function apiSetTeamModerator(
    teamId: string,
    userId: string,
    isModerator: boolean,
): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => ({
        team: mapClan(await magSetClanModerator(getMagFetch(), auth, teamId, userId, isModerator)),
    }));
}

/** Remove a member from the own team. */
export async function apiRemoveTeamMember(
    team: IApiTeam,
    userId: string,
): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => ({
        team: mapClan(
            await magKickClanMember(getMagFetch(), auth, team.team_id, userId, {
                isModerator: team.moderator_ids.includes(userId),
                hasChat: team.chat_thread_id != null,
            }),
        ),
    }));
}

/** Answer a request to join the own team. */
export async function apiAnswerTeamRequest(
    team: IApiTeam,
    { user, type, argument }: IApiTeamRequest,
    accept: boolean,
): Promise<IApiTeamResponse | IApiPopup> {
    const auth = getAuth();
    const request: IMagClanRequestRef = { type, argument, requestee: Number(user.user_id) };
    return teamChange(async () => ({
        team: mapClan(
            accept
                ? await magApproveClanRequest(
                      getMagFetch(),
                      auth,
                      team.team_id,
                      request,
                      team.chat_thread_id != null,
                  )
                : await magDenyClanRequest(getMagFetch(), auth, team.team_id, request),
        ),
    }));
}

/** Invite a user to the own team. */
export async function apiInviteToTeam(
    teamId: string,
    userId: string,
): Promise<IApiBooleanResult | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        const user = await readUser(auth, userId);
        if (magRefusesClanInvites(user?.publicUserState)) {
            return teamPopup('Der Spieler möchte keine Einladungen in Teams erhalten.');
        }
        await magInviteToClan(getMagFetch(), auth, teamId, userId);
        return { t: true };
    });
}

/** Withdraw the invites of a user to the own team that the given members sent. */
export async function apiWithdrawTeamInvite(
    teamId: string,
    inviterIds: string[],
    userId: string,
): Promise<IApiBooleanResult | IApiPopup> {
    const auth = getAuth();
    return teamChange(async () => {
        await Promise.all(
            inviterIds.map(id => magWithdrawClanInvite(getMagFetch(), auth, teamId, id, userId)),
        );
        return { t: true };
    });
}

/** Run a request for the team chat; if the user isn't in the chat yet, join it first. */
async function withTeamChat(
    auth: IMagAuth,
    teamId: string,
    request: () => Promise<IMagChatThread>,
): Promise<IMagChatThread> {
    try {
        return await request();
    } catch (error) {
        if (!(error instanceof MagError && error.responseText.includes('not a member'))) {
            throw error;
        }
        await magJoinClanChat(getMagFetch(), auth, teamId);
        return request();
    }
}

function teamThreadMessages(thread: IMagChatThread): IApiTeamMessage[] {
    return asList(thread.messages).map(m =>
        teamMessage(String(m.senderUserId), m.timeStamp, m.message),
    );
}

/** The chat of the own team. It is shown once loaded, so it is marked as read. */
export async function apiRequestTeamChat(
    teamId: string,
    chatThreadId: string,
): Promise<IApiTeamChatResponse> {
    const auth = getAuth();
    const thread = await withTeamChat(auth, teamId, () =>
        magGetChatThread(getMagFetch(), auth, chatThreadId),
    );
    markReadIfUnread(auth, thread);
    return { messages: teamThreadMessages(thread) };
}

/** Post to the chat of the own team; returns the whole chat. */
export async function apiSendTeamMessage(
    teamId: string,
    chatThreadId: string,
    text: string,
): Promise<IApiTeamChatResponse> {
    const auth = getAuth();
    const thread = await withTeamChat(auth, teamId, () =>
        magSendChatMessage(getMagFetch(), auth, chatThreadId, text),
    );
    return { messages: teamThreadMessages(thread) };
}

/**
 * Contribute to the daily boost of the own team, if there is one. Call this when the
 * user started a game; only the first one of a boost day counts.
 */
export async function apiContributeToTeamBoost(): Promise<void> {
    const auth = getAuth();
    const settings = await loadSettings(getMagFetch(), auth.locale);
    const now = Date.now();
    const dayStart = boostDayStart(settings?.properties.TeamBoostConfig, now);
    if (dayStart == null) {
        return;
    }
    const clan = (await magGetOwnClans(getMagFetch(), auth)).at(0);
    const self = asList(clan?.members).find(member => member.userId === String(auth.userId));
    // New members can only contribute from the next boost day on.
    if (clan == null || self == null || Number(self.joinedClanUtcMs) >= dayStart) {
        return;
    }
    const dictionary = parseJsonObject<IMagClanDictionary>(clan.clanDictionary);
    if (boostTime(dictionary[boostKey(auth.userId)]) >= dayStart) {
        return;
    }
    await magUpdateClanDictionary(getMagFetch(), auth, clan.clanId, boostEntry(auth.userId, now));
}

export async function apiRemoveFriend(userId: string): Promise<{ removed_id: string }> {
    await magRemoveFriend(getMagFetch(), getAuth(), userId);
    return { removed_id: userId };
}

export async function apiAddFriend(userId: string): Promise<{ added_id: string }> {
    await magAddFriend(getMagFetch(), getAuth(), userId);
    return { added_id: userId };
}

/** Find a user by exact name; `qdOpponent` is `null` if there is none. */
export async function apiFindUser(searchName: string): Promise<IApiUserSearchResponse> {
    const res = await magFindUser(getMagFetch(), getAuth(), searchName);
    return { qdOpponent: res?.apiUser ? magUserToOpponent(res.apiUser) : null };
}

/**
 * Whether a finished round is submitted right away, even if the player's turn goes
 * on. Uses the game settings loaded last, so that playing never waits for them.
 */
export function apiSubmitsEveryRound(): boolean {
    const { locale } = getAuth();
    const locales =
        cachedSettings(locale)?.properties.ClassicGameConfig?.SubmitAnswersEveryRoundEnabledLocales;
    return locales?.some(l => l.toLowerCase() === locale.toLowerCase()) ?? false;
}

/**
 * Submit a round's answers. The legacy client sends the *cumulative* answers and
 * the chosen category *index*; we resolve the room (accepting a pending invite
 * first) and hand both to {@link magPlayRounds}, which plays every round not yet
 * submitted.
 */
export async function apiRequestUploadRound(
    gameId: number,
    _isImageQuestionDisabled: 0 | 1,
    catChoice: number,
    answers: number[],
    _questionTypes: number[],
): Promise<IApiGameResponse> {
    const auth = getAuth();
    const found = await findRoom(auth, gameId);
    // Accept a pending invite before playing its first round: the invitee must
    // join the room before the engine will take their commands. Continue with the
    // room the accept returns, which already records our join.
    const room = found.inviter
        ? (await magAcceptRoomInvite(getMagFetch(), auth, found.room.id)).room
        : found.room;
    // `answers` is the cumulative legacy answer list and `catChoice` the chosen
    // category index for the new round; the MAG client turns that into the
    // engine commands for every round not yet submitted.
    try {
        const res = await magPlayRounds(getMagFetch(), auth, room, catChoice, answers);
        return await gameResponse(res.room, auth);
    } catch (error) {
        if (!(error instanceof MagError)) {
            throw error;
        }
        // The room may have been outdated, so that a category or a round was already
        // taken: try again on the current state.
        const { room: currentRoom } = await magLoadCurrentRoom(getMagFetch(), auth, room.id);
        const res = await magPlayRounds(getMagFetch(), auth, currentRoom, catChoice, answers);
        return gameResponse(res.room, auth);
    }
}

function mapPlayedGame({ room, inviter }: IMagClassicGameRoom, auth: IMagAuth): IPlayedGame {
    const play = magReadGamePlayState(room, auth.userId);
    const correct = (answersByRound: Map<number, number[]>): number =>
        [...answersByRound.values()].flat().filter(answer => answer === 0).length;
    const createdAt = Number(room.createdInUtc ?? 0);
    // An invite that was declined or ran out is no finished game.
    const finished = play.roomFinished && play.myAnswersByRound.size > 0;
    return {
        gameId: gameIdOfRoom(room.id),
        againstBot: magRoomPlayers(room, auth, inviter).opponent?.isBot === true,
        createdAt,
        finishedAt: finished ? Number(room.lastUpdatedInUtc ?? createdAt) : null,
        won: correct(play.myAnswersByRound) > correct(play.opponentAnswersByRound),
    };
}

/** The player's chance in a bot game out of `rooms`. */
async function loadBotChance(
    auth: IMagAuth,
    rooms: IMagClassicGameRoom[],
    gameId: number,
    chances: IBotChances,
): Promise<IBotChance> {
    const games = rooms.map(room => mapPlayedGame(room, auth));
    const game = games.find(g => g.gameId === gameId);
    if (!game) {
        return chances.regular;
    }
    // The statistics do not include the games against bots.
    const humanGamesPlayed = mayBeFirstGame(chances, games, game)
        ? (await apiRequestStats()).n_games_played
        : 0;
    return botChance(chances, games, game, humanGamesPlayed);
}

/**
 * Play the bot's turn in a game with `bot_turn` set. The backend does not play
 * for bots (see botPlayer.ts). The turn is decided on the current state of the
 * game; if it was already played, e.g. by another client, nothing is submitted.
 */
export async function apiPlayBotTurn(gameId: number): Promise<IApiGamesResponse> {
    const auth = getAuth();
    const rooms = await loadRooms(auth);
    const found = roomOfGame(rooms, gameId);
    const bots = await loadBotConfigForRooms(auth, [found]);
    const botId = pendingBotId(found.room, auth, found.inviter);
    let { room } = found;
    if (botId != null) {
        const chance = await loadBotChance(auth, rooms, gameId, bots.chances);
        const { categoryIndex, answers } = botTurn(
            magReadGamePlayState(room, botId),
            botStrategy(gameId, chance.playerWinChance, chance.bias),
        );
        const res = await magPlayRounds(getMagFetch(), auth, room, categoryIndex, answers, botId);
        room = res.room;
    }
    return {
        games: [mapRoomToGame(room, auth, bots.avatars, found.inviter)],
        coins: DEFAULT_COINS,
    };
}

/** The running events whose bot should have invited the own user by now. */
export async function apiRequestDueBotEvents(): Promise<IBotEvent[]> {
    const auth = getAuth();
    const { events } = await loadBotConfig(auth);
    return dueBotEvents(events, auth.userId, Date.now());
}

/** Have a bot invite the own user to a game. */
export async function apiInviteFromBot(botUserId: string): Promise<IApiBooleanResult> {
    const auth = getAuth();
    await magInviteFriendToGame(getMagFetch(), auth, auth.userId, botUserId);
    return { t: true };
}

export async function apiRequestQuiz(quizId: string): Promise<IApiQuizResponse> {
    const res = await magGetQuiz(getMagFetch(), getAuth(), quizId);
    const quiz = asList(res.apiQuizzes)[0];
    if (!quiz) {
        throw new Error(`Quiz ${quizId} not found`);
    }
    return { quiz: mapMagQuiz(quiz) };
}

export async function apiRequestUploadQuizRound(
    quizId: string,
    answers: IApiQuizAnswer[],
    giveUp = false,
): Promise<IApiQuizResponse> {
    const magAnswers = answers.map(a => ({
        answer: a.answer,
        time: a.time,
        timestamp: a.timestamp,
    }));
    const res = await magUploadQuizAnswers(getMagFetch(), getAuth(), quizId, magAnswers, giveUp);
    const quiz = asList(res.apiQuizzes)[0];
    if (!quiz) {
        throw new Error(`Quiz ${quizId} not found`);
    }
    return { quiz: mapMagQuiz(quiz) };
}

export async function apiRequestStats(): Promise<IApiStats> {
    const auth = getAuth();
    const s = await magGetPlayerStatistics(getMagFetch(), auth, auth.userId);
    return {
        rating: Number(s.rating) || 0,
        n_games_played: Number(s.numberOfGamesPlayed) || 0,
        n_games_won: Number(s.numberOfGamesWon) || 0,
        n_games_lost: Number(s.numberOfGamesLost) || 0,
        n_games_tied: Number(s.numberOfGamesTied) || 0,
        n_questions_answered: Number(s.numberOfQuestionsAnswered) || 0,
        n_questions_correct: Number(s.numberOfQuestionsCorrect) || 0,
        n_perfect_games: Number(s.numberOfPerfectGames) || 0,
        cat_stats: asList(s.playerCategoryStatistics).map(c => ({
            cat_name: c.categoryName,
            percentCorrect: Number(c.ratio) || 0,
            percent: 0,
        })),
        quiz_stats: null,
        rank: Number(s.rank) || 0,
        n_users: Number(s.numberOfUsers) || 0,
    };
}

export async function apiRequestGameStats(): Promise<IApiGameStats> {
    const res = await magGetFriendStatistics(getMagFetch(), getAuth());
    return {
        game_stats: asList(res?.apiStatisticsResponse).map(f => ({
            user_id: f.userId,
            name: f.username ?? '',
            avatar_code: f.avatarCode ?? null,
            avatar_parts: magAvatarParts(f.publicUserState),
            n_games_won: Number(f.gamesWon) || 0,
            n_games_lost: Number(f.gamesLost) || 0,
            n_games_tied: Number(f.gamestied) || 0,
        })),
    };
}
