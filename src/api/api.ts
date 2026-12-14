import { STORAGE_KEY_COOKIE } from '../consts';
import { createMagFetch, QD_SERVER } from '../settings';

import type { MagRandomOpponent, MagRawFetch } from './api-mag';
import {
    magAddFriend,
    magAuthFromSessionUser,
    magDeclineRoomInvite,
    MagError,
    magFindUser,
    magForgotPassword,
    magFriendsTopList,
    magGameResign,
    magGetFriendStatistics,
    magGetPlayerStatistics,
    magGetQuiz,
    magGetFriends,
    magGetQuizzes,
    magGlobalTopList,
    magInviteFriendToGame,
    magJoinRoom,
    magLeaveRoom,
    magLogin,
    magPlayRounds,
    magReadGamePlayState,
    magRefreshGames,
    magRegister,
    magRegisterPushId,
    magRemoveFriend,
    magStartChatThread,
    magGetChatThread,
    magGetAllMyChatThreads,
    magStartRandomGame,
    magUpdateUser,
    magUploadQuizAnswers,
} from './api-mag';
import type { IApiBooleanResult } from './IApiBooleanResult';
import type { IApiCategory } from './IApiCategory';
import type { IApiCoins } from './IApiCoins';
import { GameState, QuestionType } from './IApiGame';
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
import type { IApiSettings } from './IApiSettings';
import type { IApiStateResponse } from './IApiStateResponse';
import type { IApiStats } from './IApiStats';
import type { IApiUser } from './IApiUser';
import type { IApiUserSearchResponse } from './IApiUserSearchResponse';
import type {
    IMagAuth,
    IMagChatThread,
    IMagChatThreadMessage,
    IMagChatThreadStripped,
    IMagGameCategory,
    IMagGameQuestion,
    IMagMultiplayerRefreshResponse,
    IMagMultiplayerRoom,
    IMagQuestion,
    IMagQuestionImage,
    IMagQuiz,
    IMagRoomParticipant,
    IMagSessionUser,
    IMagUser,
} from './models';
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
            // falls back to the participant recovery in buildStateResponse.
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

/** Maps a MAG room id (UUID) to a stable numeric game id, remembering both. */
const roomIdByGameId = new Map<number, string>();
function roomToGameId(roomId: string): number {
    let hash = 0;
    for (let i = 0; i < roomId.length; i++) {
        // Keep it a bounded non-negative 31-bit-ish integer without bitwise ops.
        hash = (hash * 31 + roomId.charCodeAt(i)) % 2147483647;
    }
    roomIdByGameId.set(hash, roomId);
    return hash;
}

/** Resolve the MAG room id for a legacy numeric game id (for later wiring). */
export function magRoomIdForGameId(gameId: number): string | undefined {
    return roomIdByGameId.get(gameId);
}

function asList<T>(value: T | T[] | null | undefined): T[] {
    if (value == null) {
        return [];
    }
    return Array.isArray(value) ? value : [value];
}

function participantName(p: IMagRoomParticipant): string {
    const fromMeta = p.metadata?.find(m => m.key === 'username')?.value;
    return fromMeta ?? p.usernameForTag ?? p.username ?? 'Gegner';
}

function participantAvatar(p: IMagRoomParticipant): string {
    return p.metadata?.find(m => m.key === 'avatarCode')?.value ?? '';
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
 * Reconstruct a legacy {@link IApiGame} from a MAG room. The per-round play
 * facts (chosen category, my/opponent answers, first mover, resignation) are
 * digested by {@link magReadGamePlayState}; here we rebuild the flat questions,
 * answers and category choices in round order and derive state/your_turn.
 */
function mapRoomToGame(
    room: IMagMultiplayerRoom,
    myUserId: string,
    inviter?: IMagRoomParticipant,
): IApiGame {
    const everyone = [...asList(room.participants), ...asList(room.participantHistory)];
    const opponentP = inviter ?? everyone.find(p => String(p.userId) !== String(myUserId));
    // A random-matchmaking room the server opened for us alone: no human has
    // been matched into it yet. We play the first round, the opponent joins later.
    const awaitingRandomOpponent = inviter == null && opponentP == null;
    const opponent: IApiOpponent = {
        user_id: opponentP?.userId ?? '',
        name: opponentP
            ? participantName(opponentP)
            : awaitingRandomOpponent
              ? 'Zufälliger Gegner'
              : 'Gegner',
        avatar_code: opponentP ? participantAvatar(opponentP) : '',
        rating: 0,
        n_approved_questions: 0,
    };

    // The engine state (categories, answers, who played what) is digested by the
    // MAG client; here we only translate it into the legacy shapes.
    const play = magReadGamePlayState(room, myUserId);
    const resignedBy = play.resignedByUserId;

    const questions: IApiQuestion[] = [];
    const catChoices: number[] = [];
    const yourAnswers: number[] = [];
    const opponentAnswers: number[] = [];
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
            catChoices.push(catIndex >= 0 ? catIndex : 0);
        }
        yourAnswers.push(...(play.myAnswersByRound.get(round.roundIndex) ?? []));
        opponentAnswers.push(...(play.opponentAnswersByRound.get(round.roundIndex) ?? []));
    }

    const myRoundsDone = play.myAnswersByRound.size;
    const opponentRoundsDone = play.opponentAnswersByRound.size;
    const opponentActive = everyone.some(
        p => String(p.userId) === opponent.user_id && p.type !== 'inactive',
    );
    // Room lifecycle: `roomStatus` is `finished` only when the game has ended
    // normally; `closed` just marks a private 2-player room (invite_only) and is
    // the normal status for an in-progress classic game, so it is NOT an "ended"
    // signal. An entry from `receivedInvites` is a pending invitation we have not
    // accepted yet. Everything else is inferred from the play record.
    const gameOver =
        resignedBy != null ||
        room.roomStatus === 'finished' ||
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

    // Exactly one player is on turn. A player who owes a response to a round the
    // opponent already played (opponent is ahead) is on turn; when both have
    // completed the same number of rounds it is the first mover of the next round
    // who acts (the one who initiates it by picking its category). Before round 0
    // is played the first mover is the INVITEE: a friend game is "pending
    // acceptance" on the inviter's side until the invitee accepts and plays round
    // 1. So when we hold a received invite the invitee is us; for a game we sent
    // it is the opponent. In a random room nobody else has joined yet, we start.
    const effectiveFirstMover =
        play.firstMoverUserId ??
        (inviter != null || awaitingRandomOpponent ? String(myUserId) : opponent.user_id);
    const iAmFirstMover = effectiveFirstMover === String(myUserId);
    let yourTurn: boolean;
    if (gameOver) {
        yourTurn = false;
    } else if (opponentRoundsDone > myRoundsDone) {
        yourTurn = true;
    } else if (myRoundsDone > opponentRoundsDone) {
        yourTurn = false;
    } else {
        // Equal counts: the first mover of round `myRoundsDone` is on turn.
        const nextRoundFirstMoverIsMe = myRoundsDone % 2 === 0 ? iAmFirstMover : !iAmFirstMover;
        yourTurn = nextRoundFirstMoverIsMe;
    }

    const lastUpdated = Number(room.lastUpdatedInUtc ?? room.createdInUtc ?? Date.now());
    const elapsedMin = Math.max(0, Math.floor((Date.now() - lastUpdated) / 60000));

    return {
        nounce: 0,
        game_id: roomToGameId(room.id),
        your_question_types: yourAnswers.map(() => QuestionType.NORMAL),
        opponent_answers: opponentAnswers,
        your_answers: yourAnswers,
        opponent_question_types: opponentAnswers.map(() => QuestionType.NORMAL),
        cat_choices: catChoices,
        is_image_question_disabled: false,
        mutual: null,
        elapsed_min: elapsedMin,
        messages: [],
        state,
        mode: 0,
        your_turn: yourTurn,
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

function gameResponse(
    room: IMagMultiplayerRoom,
    myUserId: string,
    inviter?: IMagRoomParticipant,
): IApiGameResponse {
    return { game: mapRoomToGame(room, myUserId, inviter), coins: DEFAULT_COINS, popup: null };
}

/** Fetch the room for a legacy game id via a refresh. */
async function findRoom(
    auth: IMagAuth,
    gameId: number,
): Promise<{ room: IMagMultiplayerRoom; isInvite: boolean; inviter?: IMagRoomParticipant }> {
    const refresh = await magRefreshGames(getMagFetch(), auth);
    // Check invites FIRST: a received invite's room is also delivered in `rooms`,
    // so matching `rooms` first would mask the invite and lose the inviter (whom
    // the invitee-first turn logic needs) and the pending-accept step.
    const invite = asList(refresh.receivedInvites).find(
        i => i.room && roomToGameId(i.room.id) === gameId,
    );
    if (invite) {
        return { room: invite.room, isInvite: true, inviter: invite.inviter };
    }
    const room = asList(refresh.rooms).find(r => roomToGameId(r.id) === gameId);
    if (room) {
        return { room, isInvite: false };
    }
    throw new Error(`Game ${gameId} not found`);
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
        name: u.username,
        only_chat_with_friends: false,
        q_reviewer: 0,
        qc: false,
        quizzes: [],
        show_gift: false,
        user_id: u.userId,
    };
}

function magUserToOpponent(u: IMagUser): IApiOpponent {
    return {
        user_id: u.userId,
        name: u.username,
        avatar_code: u.avatarCode ?? '',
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

function opponentUserId(room: IMagMultiplayerRoom, myUserId: string): string | undefined {
    const everyone = [...asList(room.participants), ...asList(room.participantHistory)];
    return everyone.find(p => String(p.userId) !== String(myUserId))?.userId;
}

/** A minimal, static approximation of the legacy `settings` blob. */
const DEFAULT_SETTINGS: IApiSettings = {
    wiq_enabled: false,
    ppf: 0,
    feos: 0,
    n_image_question_retries: 0,
    facebook_events_enabled: false,
    free_coin_generation_time: 0,
    admob_med_id: '',
    splash_freq: 0,
    refresh_table_freq: 0,
    lifelines_enabled: false,
    lifelines: {},
    max_free_games: 0,
    check_limbo_games: false,
    coin_bundles: {
        coins_bundle_1: { color: '', text: '', coins: 0, coins_str: '' },
        coins_bundle_2: { color: '', text: '', coins: 0, coins_str: '' },
        coins_bundle_3: { color: '', text: '', coins: 0, coins_str: '' },
        coins_bundle_4: { color: '', text: '', coins: 0, coins_str: '' },
        coins_bundle_5: { color: '', text: '', coins: 0, coins_str: '' },
    },
    fulmium: false,
    feo: false,
    recommended_opponents_enabled: false,
    n_free_coins_per_generation: 0,
    cqm_enabled: false,
    give_up_point_loss: 0,
    override: { QUIZZES_MENU_NAME: 'Quizze' },
    n_starting_coins: 0,
    email_if_no_push_token: false,
    refresh_frequency: 0,
    monthly_quiz_enabled: false,
    is_davinci: true,
};

/**
 * Best-effort: load each chat thread and attach its messages to ONE game whose
 * opponent is a member. Chat is per-opponent, so a thread can match several
 * games vs that opponent — but the message store is global and the UI filters it
 * by opponent, so attaching to a single game suffices. We must NOT attach to
 * every match: the legacy messages reducer dedupes new entries against the
 * pre-action state (not the in-progress one), so the same message id arriving on
 * N games in one response is pushed N times. Failures are swallowed so a chat
 * hiccup never blocks the game list.
 */
async function attachChatHistory(auth: IMagAuth, games: IApiGame[]): Promise<void> {
    if (games.length === 0) {
        return;
    }
    let stripped: IMagChatThreadStripped[];
    try {
        const res = await magGetAllMyChatThreads(getMagFetch(), auth);
        stripped = asList(res.chatThreadsStripped);
    } catch {
        return;
    }
    if (stripped.length === 0) {
        return;
    }
    const threads = await Promise.all(
        stripped.map(s => magGetChatThread(getMagFetch(), auth, s.chatThreadId).catch(() => null)),
    );
    for (const thread of threads) {
        if (thread == null) {
            continue;
        }
        const members = asList(thread.members).map(String);
        const msgs = threadMessages(thread);
        if (msgs.length === 0) {
            continue;
        }
        const game = games.find(g => {
            const oppId = String(g.opponent.user_id);
            return oppId !== '' && members.includes(oppId);
        });
        if (game) {
            game.messages = [...game.messages, ...msgs];
        }
    }
}

async function buildStateResponse(
    auth: IMagAuth,
    self?: { name: string; email: string; avatarCode: string | null },
): Promise<IApiStateResponse> {
    const [refresh, quizzesRes, friendsRes] = await Promise.all([
        magRefreshGames(getMagFetch(), auth),
        magGetQuizzes(getMagFetch(), auth).catch(() => ({ apiQuizzes: [] as IMagQuiz[] })),
        magGetFriends(getMagFetch(), auth).catch(() => ({ apiUserList: [] as IMagUser[] })),
    ]);
    const games = mapRefreshToGames(refresh, auth.userId);
    await attachChatHistory(auth, games);
    const quizzes = asList(quizzesRes.apiQuizzes).map(mapMagQuiz);
    const friends = asList(friendsRes.apiUserList).map(magUserToApiUser);
    // On a reload we have no session user; recover name/avatar from our own
    // participant entry in one of the rooms, otherwise fall back.
    const me =
        self ??
        (() => {
            for (const room of asList(refresh.rooms)) {
                const mine = [
                    ...asList(room.participants),
                    ...asList(room.participantHistory),
                ].find(p => String(p.userId) === String(auth.userId));
                if (mine) {
                    return {
                        name: participantName(mine),
                        email: '',
                        avatarCode: participantAvatar(mine) || null,
                    };
                }
            }
            return { name: 'Spieler', email: '', avatarCode: null };
        })();
    const user: IApiUser = {
        avatar_code: me.avatarCode,
        avatar: null,
        blocked: null,
        board_game_player: false,
        coins: null,
        device_tokens: null,
        email: me.email,
        enough_questions: true,
        facebook_id: null,
        friends,
        games,
        name: me.name,
        only_chat_with_friends: false,
        q_reviewer: 0,
        qc: false,
        quizzes,
        show_gift: false,
        user_id: auth.userId,
    };
    return { fullscreen_promos: [], logged_in: true, user, settings: DEFAULT_SETTINGS };
}

function mapRefreshToGames(refresh: IMagMultiplayerRefreshResponse, myUserId: string): IApiGame[] {
    // A received invite's room is also delivered in `rooms`. Map invites first
    // (they carry the inviter, so the invitee is correctly shown as first mover)
    // and drop the duplicate plain-room copy, otherwise the same game appears
    // twice (once as "Anfrage", once wrongly as "Warte auf Annahme").
    const invites = asList(refresh.receivedInvites).filter(
        invite => invite.room?.gameType === 'nqd_engine_v2',
    );
    const invitedRoomIds = new Set(invites.map(invite => invite.room.id));
    const games = asList(refresh.rooms)
        .filter(room => room.gameType === 'nqd_engine_v2' && !invitedRoomIds.has(room.id))
        .map(room => mapRoomToGame(room, myUserId));
    const inviteGames = invites.map(invite => mapRoomToGame(invite.room, myUserId, invite.inviter));
    return [...games, ...inviteGames];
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
): Promise<IApiPopup | { cookie: string; body: IApiStateResponse }> {
    let sessionUser: IMagSessionUser;
    try {
        sessionUser = await magLogin(getMagFetch(), userName, password, QD_SERVER.locale);
    } catch (e) {
        return magErrorToPopup(e, 'Anmeldung fehlgeschlagen');
    }
    currentAuth = magAuthFromSessionUser(sessionUser);
    currentSelf = {
        name: sessionUser.username,
        email: sessionUser.email ?? '',
        avatarCode: sessionUser.avatarCode ?? null,
    };
    const body = await buildStateResponse(currentAuth, currentSelf);
    // The cookie carries the MAG auth plus the own profile (incl. email, which no
    // other endpoint returns); the thunks persist it in localStorage and
    // getAuth() restores both after a reload.
    return { cookie: serializeCookie(currentAuth, currentSelf), body };
}

export async function apiCreateUser(
    userName: string,
    email: string,
    password: string,
): Promise<IApiPopup | { cookie: string; body: IApiStateResponse }> {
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
        name: sessionUser.username,
        email: sessionUser.email ?? '',
        avatarCode: sessionUser.avatarCode ?? null,
    };
    const body = await buildStateResponse(currentAuth, currentSelf);
    return { cookie: serializeCookie(currentAuth, currentSelf), body };
}

/**
 * Request a password reset email (`user/quizduel/forgotPassword`). Always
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

export async function apiUpdateUser(
    userName: string,
    email: string,
    password: string | null,
): Promise<IApiPopup | { user: IApiUser }> {
    const res = await magUpdateUser(getMagFetch(), getAuth(), {
        username: userName,
        email,
        ...(password == null ? {} : { password }),
    });
    return { user: magUserToApiUser(res.apiUser) };
}

export async function apiUpdateAvatar(avatarCode: string): Promise<IApiBooleanResult> {
    await magUpdateUser(getMagFetch(), getAuth(), { avatarCode });
    return { t: true };
}

export async function apiAddDeviceTokenAndroid(
    deviceToken: string,
    _deviceType: string,
): Promise<IApiBooleanResult> {
    await magRegisterPushId(getMagFetch(), getAuth(), deviceToken, deviceToken);
    return { t: true };
}

export async function apiRequestState(): Promise<IApiStateResponse> {
    // getAuth() also restores the persisted own profile (incl. email) into
    // currentSelf; pass it so a reload keeps the Profile screen populated.
    const auth = getAuth();
    return buildStateResponse(auth, currentSelf);
}

export async function apiRequestGames(gameIds: number[]): Promise<IApiGamesResponse> {
    const auth = getAuth();
    const refresh = await magRefreshGames(getMagFetch(), auth);
    const ids = new Set(gameIds);
    // Use the same mapping as the full-state build so received invites keep their
    // inviter context (invitee-first turn logic) and the room/invite duplicate is
    // de-duped; re-mapping `rooms` alone dropped the invite context and wrongly
    // flipped the invitee's `your_turn` to false on refresh (play button disabled).
    const games = mapRefreshToGames(refresh, auth.userId).filter(game => ids.has(game.game_id));
    // The Game view refreshes itself via loadGame -> apiRequestGames (not
    // loadData), so chat history must be attached here too or an open game never
    // shows new incoming messages.
    await attachChatHistory(auth, games);
    return { games, coins: DEFAULT_COINS };
}

export async function apiRequestGame(gameId: number): Promise<IApiGameResponse> {
    const auth = getAuth();
    const { room, inviter } = await findRoom(auth, gameId);
    return gameResponse(room, auth.userId, inviter);
}

export async function apiRequestGameM(gameId: number): Promise<IApiGameResponse> {
    return apiRequestGame(gameId);
}

export async function apiCreateGame(
    opponentId: string,
    _mode = 0,
    _wasRecommended = 0,
): Promise<IApiGameResponse> {
    const auth = getAuth();
    const res = await magInviteFriendToGame(getMagFetch(), auth, opponentId);
    return gameResponse(res.room, auth.userId);
}

/** Who a random game is matched against: a random human or a bot. */
export type RandomOpponent = MagRandomOpponent;

export async function apiCreateRandomGame(
    opponent: RandomOpponent = 'human',
): Promise<IApiGameResponse> {
    const auth = getAuth();
    const res = await magStartRandomGame(getMagFetch(), auth, opponent);
    const room = asList(res.updatedRooms)[0];
    if (room) {
        return gameResponse(room, auth.userId);
    }
    // No room yet (still matchmaking): surface a popup the UI can show.
    return {
        game: null as unknown as IApiGame,
        coins: DEFAULT_COINS,
        popup: { popup_title: 'Suche Gegner', popup_mess: res.status ?? 'Matchmaking läuft…' },
    };
}

export async function apiDeclineGame(gameId: number): Promise<IApiBooleanResult> {
    const auth = getAuth();
    const { room } = await findRoom(auth, gameId);
    const opponent = [...asList(room.participants), ...asList(room.participantHistory)].find(
        p => String(p.userId) !== String(auth.userId),
    );
    await magDeclineRoomInvite(getMagFetch(), auth, room.id, opponent?.userId ?? '');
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
    return gameResponse(res.room, auth.userId);
}

export async function apiSendMessage(
    gameId: number,
    text: string,
): Promise<IApiSendMessageResponse> {
    const auth = getAuth();
    const { room } = await findRoom(auth, gameId);
    const opponentId = opponentUserId(room, auth.userId);
    if (opponentId == null) {
        throw new Error(`No opponent to chat with for game ${gameId}`);
    }
    // Chat is a per-opponent thread (chatthread service), not per room. Posting
    // via startNewChatThread with tryFindExistingThread reuses the existing 1:1
    // thread (or creates it) and returns the whole history, which the reducer
    // dedupes by id.
    const thread = await magStartChatThread(getMagFetch(), auth, [Number(opponentId)], text);
    return { m: threadMessages(thread) };
}

export async function apiRemoveFriend(userId: string): Promise<{ removed_id: string }> {
    await magRemoveFriend(getMagFetch(), getAuth(), userId);
    return { removed_id: userId };
}

export async function apiAddFriend(userId: string): Promise<{ added_id: string }> {
    await magAddFriend(getMagFetch(), getAuth(), userId);
    return { added_id: userId };
}

export async function apiFindUser(searchName: string): Promise<IApiUserSearchResponse | IApiPopup> {
    const res = await magFindUser(getMagFetch(), getAuth(), searchName);
    const opponent = magUserToOpponent(res.apiUser);
    return { qdOpponent: opponent, users: [opponent] };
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
    const { room, isInvite } = await findRoom(auth, gameId);
    // Accept a pending invite before playing its first round: the invitee must
    // join the room before the engine will take their commands.
    if (isInvite) {
        await magJoinRoom(getMagFetch(), auth, room.id);
    }
    // `answers` is the cumulative legacy answer list and `catChoice` the chosen
    // category index for the new round; the MAG client turns that into the
    // engine commands for every round not yet submitted.
    const res = await magPlayRounds(getMagFetch(), auth, room, catChoice, answers);
    return gameResponse(res.room, auth.userId);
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
export interface IApiDailyChallengeQuestion {
    type: 'text';
    revision: string;
    revision_id: number;
    question: string;
    wrong1: string;
    wrong2: string;
    wrong3: string;
    correct: string;
    image: null;
    created: string; // 2018-07-06T13:02:52.000000+00:00
    locale: string; // "de_DE"
}

export interface IApiDailyChallengeResponse {
    todaysChallenge: {
        locale: string; // de-DE
        challengeDate: string; // "2019-01-20",
        questions: {
            id: number;
            name: string;
            color: string;
            questions: IApiDailyChallengeQuestion[];
        }[];
    };
    tomorrowsCategory: {
        id: number;
        name: string;
        color: string;
    };
}

export function apiRequestDailyChallenge(
    _challengeSize: number,
): Promise<IApiDailyChallengeResponse> {
    // Not ported: the classic daily challenge has no equivalent on the MAG
    // backend (it became the separate "DailyQuiz" feature).
    return Promise.reject(new Error('Daily challenge is not supported on the MAG backend'));
}

export interface IApiDailyChallengeUploadResponse {
    locale: string; // de-DE
    friendTopList: IApiRatingUser[];
    maxScore: number;
    topList: IApiRatingUser[];
}

export function apiUploadDailyChallenge(_score: number): Promise<IApiDailyChallengeUploadResponse> {
    // Not ported — see apiRequestDailyChallenge.
    return Promise.reject(new Error('Daily challenge is not supported on the MAG backend'));
}

export interface IApiRatingUser extends IApiOpponent {
    score: number;
}

export interface IApiTopListRatingResponse {
    users: IApiRatingUser[];
}

export async function apiRequestTopListRating(mode = 2): Promise<IApiTopListRatingResponse> {
    const auth = getAuth();
    // mode 1 = friends list; anything else = global rating list.
    const res =
        mode === 1
            ? await magFriendsTopList(getMagFetch(), auth)
            : await magGlobalTopList(getMagFetch(), auth);
    const users: IApiRatingUser[] = asList(res.apiUserList).map(u => ({
        ...magUserToOpponent(u),
        score: Number(u.score ?? u.rating) || 0,
    }));
    return { users };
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
        game_stats: asList(res.apiStatisticsResponse).map(f => ({
            user_id: f.userId,
            name: f.username,
            avatar_code: f.avatarCode ?? null,
            n_games_won: Number(f.gamesWon) || 0,
            n_games_lost: Number(f.gamesLost) || 0,
            n_games_tied: Number(f.gamestied) || 0,
        })),
    };
}
