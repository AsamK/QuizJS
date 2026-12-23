// Client for the modern encrypted MAG/Davinci Quiz backend
// (api.prod.magbackend.se).
//
// Transport: every request is a JSON envelope -> gzip -> AES-256-CBC (shared
// key + per-request random IV) -> raw POST body. The response is encrypted
// with the same key and the same IV (sent in the `payload-session` header),
// then gzipped. Authenticated calls additionally carry a `ticket`.
//
// See src/api/models.ts for the request/response types.

import type {
    IMagAuth,
    IMagAvatarComponent,
    IMagChatThread,
    IMagChatThreadMessage,
    IMagChatThreadStripped,
    IMagChatThreadsResponse,
    IMagClan,
    IMagClanAction,
    IMagClanChanges,
    IMagClanDictionary,
    IMagClanInvite,
    IMagClanInvitesResponse,
    IMagClanRequestRef,
    IMagClanResponse,
    IMagClanSearchResponse,
    IMagClassicGameRoom,
    IMagEngineCommand,
    IMagForgotPasswordResponse,
    IMagFriendStatisticsResponse,
    IMagGameRound,
    IMagMatchmakingResponse,
    IMagMultiplayerRefreshResponse,
    IMagMultiplayerRoom,
    IMagParsedGameState,
    IMagPlayer,
    IMagPlayerClansResponse,
    IMagPlayerStatistics,
    IMagPublicUserState,
    IMagQuizAnswerInput,
    IMagQuizzesResponse,
    IMagRoomParticipant,
    IMagRoomPlayers,
    IMagRoomResponse,
    IMagSessionUser,
    IMagSettings,
    IMagSettingsResponse,
    IMagUpdateUserFields,
    IMagUserListResponse,
    IMagUserResponse,
    IMagUserStateResponse,
    MagBotAvatars,
} from './models';

export const MAG_HOST = 'api.prod.magbackend.se';

const MAG_SERVER_KEY_HEX = 'F19318F90AEDB74DFCDFF1EAA582F2E7AA3488EE8A645E18B50CBBA3511AAFDB';
const MAG_TICKET_SALT = 'n7wk93';
// The application id and key used for every call.
const MAG_APPLICATION_ID = 27;
const MAG_APPLICATION_KEY = '7mj63q1afcd5';
const MAG_VERSION = '1.73.04';
// Path prefix of the account, social, statistics and quiz endpoints.
const MAG_USER = 'user/quizduel';

// Multiplayer templates for the classic game.
const MAG_CLASSIC_ROOM_TEMPLATE = 'qd_classic_game_template';
const MAG_CLASSIC_MATCHMAKING_TEMPLATE = 'qd_classic_game_matchmaking_template';
const MAG_CLASSIC_RANKING_TEMPLATE = 'qd_classic_game_elo';
// The `gameType` of classic 1v1 rooms.
const MAG_CLASSIC_GAME_TYPE = 'nqd_engine_v2';
// User state type of the public profile (level, cosmetics incl. the composed
// avatar, …) that other players see as `publicUserState` / `publicWriteState`.
const MAG_PUBLIC_USER_STATE_TYPE = 'public_client_read_write_type';
// Type of the chat threads that belong to a team.
const MAG_CLAN_THREAD_TYPE = 'clan';
// The kind of team in the game.
const MAG_CLAN_DEFINITION = 'quiz_team';
// Percentage of image questions requested for a new game.
const MAG_IMAGE_QUESTION_PERCENT = '20';

// ---------------------------------------------------------------------------
// Low-level crypto / codec helpers (Web Crypto + CompressionStream)
// ---------------------------------------------------------------------------

function hexToBytes(hex: string): Uint8Array {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
        out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
}

function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes, byte => (byte < 16 ? '0' : '') + byte.toString(16)).join('');
}

const MAG_SERVER_KEY = hexToBytes(MAG_SERVER_KEY_HEX);

async function magImportKey(): Promise<CryptoKey> {
    return crypto.subtle.importKey(
        'raw',
        MAG_SERVER_KEY as BufferSource,
        { name: 'AES-CBC' },
        false,
        ['encrypt', 'decrypt'],
    );
}

async function magEncrypt(iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
    const key = await magImportKey();
    const algorithm = { name: 'AES-CBC', iv: iv as BufferSource };
    return new Uint8Array(await crypto.subtle.encrypt(algorithm, key, data as BufferSource));
}

async function magDecrypt(iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
    const key = await magImportKey();
    const algorithm = { name: 'AES-CBC', iv: iv as BufferSource };
    return new Uint8Array(await crypto.subtle.decrypt(algorithm, key, data as BufferSource));
}

async function magSha1Hex(text: string): Promise<string> {
    const encoded = new TextEncoder().encode(text) as BufferSource;
    return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-1', encoded)));
}

async function pumpStream(
    data: Uint8Array,
    transform: GenericTransformStream,
): Promise<Uint8Array> {
    const writer = transform.writable.getWriter();
    void writer.write(data);
    void writer.close();
    return new Uint8Array(await new Response(transform.readable).arrayBuffer());
}

async function gzip(data: Uint8Array): Promise<Uint8Array> {
    return pumpStream(data, new CompressionStream('gzip'));
}

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
    return pumpStream(data, new DecompressionStream('gzip'));
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

/**
 * Transport used by the MAG client: POST the already-encrypted body (with the
 * IV in the `payload-session` header) and return the raw response bytes. CORS
 * forces this through a proxy; the concrete transport is built in `settings`
 * (`createMagFetch`) so this module stays free of proxy/transport details.
 */
export type MagRawFetch = (
    uri: string,
    body: Uint8Array,
    ivHex: string,
) => Promise<{ status: number; body: Uint8Array }>;

export class MagError extends Error {
    public readonly status: number;
    public readonly responseText: string;

    public constructor(status: number, message: string, responseText: string) {
        super(message);
        this.name = 'MagError';
        this.status = status;
        this.responseText = responseText;
    }
}

function safeText(bytes: Uint8Array): string {
    try {
        return new TextDecoder().decode(bytes);
    } catch {
        return bytesToHex(bytes);
    }
}

async function magCall<T>(
    fetchRaw: MagRawFetch,
    uri: string,
    envelope: Record<string, unknown>,
): Promise<T> {
    const compressed = await gzip(new TextEncoder().encode(JSON.stringify(envelope)));
    const iv = crypto.getRandomValues(new Uint8Array(16));
    const encrypted = await magEncrypt(iv, compressed);

    const { status, body } = await fetchRaw(uri, encrypted, bytesToHex(iv));

    // Some endpoints (e.g. `clan/invite/decline`) answer with nothing on success.
    if (body.length === 0 && status >= 200 && status < 300) {
        return null as T;
    }

    let text: string;
    try {
        text = new TextDecoder().decode(await gunzip(await magDecrypt(iv, body)));
    } catch {
        // Not a valid encrypted/gzipped Davinci body (e.g. a plain gateway error).
        throw new MagError(status, 'Could not decode Davinci response', safeText(body));
    }

    // Some endpoints (addFriend, removeFriend, …) answer with the literal JSON
    // `null` on success, so guard against a null payload before reading fields.
    // Others (e.g. unrouted/5xx paths) answer with a plain, non-JSON string such
    // as `internal error`; parse defensively so that surfaces as a clean MagError
    // instead of an uncaught `SyntaxError` crashing the app.
    let parsed: (T & { exception?: string; message?: string; description?: string }) | null;
    try {
        parsed = JSON.parse(text) as
            | (T & { exception?: string; message?: string; description?: string })
            | null;
    } catch {
        throw new MagError(status, text.trim() || 'Davinci error', text);
    }
    if (status < 200 || status >= 300 || parsed?.exception != null) {
        // The backend returns both a human `description` ("login failed") and a
        // prefixed `message` ("LOGIN_FAILED: login failed"); prefer the former.
        throw new MagError(status, parsed?.description ?? parsed?.message ?? 'Davinci error', text);
    }
    return parsed as T;
}

// ---------------------------------------------------------------------------
// Envelope + ticket
// ---------------------------------------------------------------------------

function magCountryForLocale(locale: string): string {
    const parts = locale.split('_');
    return (parts[1] ?? parts[0]).toUpperCase();
}

function magBaseEnvelope(locale: string): Record<string, unknown> {
    return {
        userId: 0,
        applicationId: MAG_APPLICATION_ID,
        applicationKey: MAG_APPLICATION_KEY,
        timestamp: '',
        localTimestamp: String(Date.now()),
        localTimeZone: 'Europe/Berlin',
        version: MAG_VERSION,
        session: '',
        ticket: '',
        platform: 'Android',
        locale,
        premium: false,
        deviceModel: 'Pixel 6',
        osVersion: '13',
        advertisingId: '',
        deviceId: '',
        clientGeneratedId: '',
        attributionProviderId: '',
        tracks: [],
    };
}

/**
 * ticket = sha1_hex_lowercase(salt + version + lastUriSegment + session + timestamp).
 * The same timestamp is placed in the envelope.
 */
async function magTicket(uri: string, session: string, timestamp: string): Promise<string> {
    const lastSegment = uri.slice(uri.lastIndexOf('/') + 1);
    return magSha1Hex(MAG_TICKET_SALT + MAG_VERSION + lastSegment + session + timestamp);
}

async function magAuthedCall<T>(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    uri: string,
    extraFields: Record<string, unknown> = {},
): Promise<T> {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const envelope = magBaseEnvelope(auth.locale);
    envelope.userId = Number(auth.userId);
    envelope.session = auth.session;
    envelope.timestamp = timestamp;
    envelope.ticket = await magTicket(uri, auth.session, timestamp);
    envelope.quizDuelLocale = auth.locale;
    envelope.country = magCountryForLocale(auth.locale);
    Object.assign(envelope, extraFields);
    return magCall<T>(fetchRaw, uri, envelope);
}

export function magAuthFromSessionUser(user: IMagSessionUser): IMagAuth {
    return { userId: user.userId, session: user.session, locale: user.locale };
}

// ---------------------------------------------------------------------------
// Authentication  (login, create)
// ---------------------------------------------------------------------------

/**
 * Log in a classic Quiz account. `password` is sent as plaintext (the
 * backend hashes it). `quizLocale` must match the account's region
 * (e.g. `de_DE`) — a wrong region returns "login failed" even for a correct
 * password.
 */
export async function magLogin(
    fetchRaw: MagRawFetch,
    username: string,
    password: string,
    quizLocale: string,
): Promise<IMagSessionUser> {
    const envelope = magBaseEnvelope(quizLocale);
    envelope.country = magCountryForLocale(quizLocale);
    envelope.username = username;
    envelope.password = password;
    envelope.quizDuelLocale = quizLocale;
    return magCall<IMagSessionUser>(fetchRaw, `${MAG_USER}/login`, envelope);
}

/** Register a new classic Quiz account (`create`). */
export async function magRegister(
    fetchRaw: MagRawFetch,
    username: string,
    password: string,
    email: string,
    avatarCode: string,
    quizLocale: string,
): Promise<IMagSessionUser> {
    const envelope = magBaseEnvelope(quizLocale);
    envelope.country = magCountryForLocale(quizLocale);
    envelope.username = username;
    envelope.password = password;
    envelope.email = email;
    envelope.avatarCode = avatarCode;
    envelope.quizDuelLocale = quizLocale;
    return magCall<IMagSessionUser>(fetchRaw, `${MAG_USER}/create`, envelope);
}

/**
 * Request a password reset (`forgotPassword`, no login). The
 * backend sends a password-reset email to `email` (which must belong to an
 * account in `quizLocale`'s region) and answers with the user's id/token.
 */
export async function magForgotPassword(
    fetchRaw: MagRawFetch,
    email: string,
    quizLocale: string,
): Promise<IMagForgotPasswordResponse> {
    const envelope = magBaseEnvelope(quizLocale);
    envelope.country = magCountryForLocale(quizLocale);
    envelope.email = email;
    envelope.quizDuelLocale = quizLocale;
    return magCall<IMagForgotPasswordResponse>(fetchRaw, `${MAG_USER}/forgotPassword`, envelope);
}

// ---------------------------------------------------------------------------
// Account  (updateUser, user/registerPushId)
// ---------------------------------------------------------------------------

export async function magUpdateUser(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    fields: IMagUpdateUserFields,
): Promise<IMagUserResponse> {
    return magAuthedCall<IMagUserResponse>(fetchRaw, auth, `${MAG_USER}/updateUser`, {
        ...fields,
    });
}

/** Register a push notification token (`user/registerPushId`). */
export async function magRegisterPushId(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    firebaseToken: string,
    deviceToken: string,
): Promise<IMagSessionUser> {
    return magAuthedCall<IMagSessionUser>(fetchRaw, auth, 'user/registerPushId', {
        user: { firebaseToken, deviceToken },
    });
}

/** Unregister a push notification token (`user/unregisterPushId`). */
export async function magUnregisterPushId(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    firebaseToken: string,
    deviceToken: string,
): Promise<IMagSessionUser> {
    return magAuthedCall<IMagSessionUser>(fetchRaw, auth, 'user/unregisterPushId', {
        user: { firebaseToken, deviceToken },
    });
}

// ---------------------------------------------------------------------------
// Public profile  (userstate/readUserState2, userstate/writeUserState2)
// ---------------------------------------------------------------------------

/** The own public profile as a JSON string, `null` if none was written yet. */
export async function magReadPublicUserState(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<string | null> {
    const res = await magAuthedCall<IMagUserStateResponse>(
        fetchRaw,
        auth,
        'userstate/readUserState2',
        { userStateType: MAG_PUBLIC_USER_STATE_TYPE, userStateNamespace: null },
    );
    return res.userStateData || null;
}

/**
 * Replace the own public profile with `state` (a JSON string). The backend
 * stores it as given, so callers must keep the fields they do not change.
 * Resolves to the stored state.
 */
export async function magWritePublicUserState(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    state: string,
): Promise<string | null> {
    const res = await magAuthedCall<IMagUserStateResponse>(
        fetchRaw,
        auth,
        'userstate/writeUserState2',
        {
            userStateType: MAG_PUBLIC_USER_STATE_TYPE,
            userStateNamespace: null,
            userStateData: state,
        },
    );
    return res.userStateData || null;
}

/**
 * Set the composed avatar in the own public profile, keeping its other fields.
 * An empty list removes the composed avatar. Resolves to the stored avatar.
 */
export async function magUpdateAvatarComponents(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    components: IMagAvatarComponent[],
): Promise<IMagAvatarComponent[] | null> {
    const current = await magReadPublicUserState(fetchRaw, auth);
    let state: Record<string, unknown> = {};
    if (current) {
        const parsed = JSON.parse(current) as unknown;
        if (typeof parsed !== 'object' || parsed == null || Array.isArray(parsed)) {
            throw new Error('Unexpected public profile format');
        }
        state = parsed as Record<string, unknown>;
    }
    const cosmetics = (state.CosmeticsPublicData ?? {}) as Record<string, unknown>;
    state.CosmeticsPublicData = {
        ...cosmetics,
        AvatarData: {
            ...((cosmetics.AvatarData ?? {}) as Record<string, unknown>),
            Components: components.map(c => ({ tID: c.tID, iID: c.iID, cID: c.cID ?? '' })),
        },
    };
    return magAvatarParts(await magWritePublicUserState(fetchRaw, auth, JSON.stringify(state)));
}

// ---------------------------------------------------------------------------
// Friends & social  (account endpoints)
// ---------------------------------------------------------------------------

/** The backend answers `null` if the user has no friends. */
export async function magGetFriends(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<IMagUserListResponse | null> {
    return magAuthedCall<IMagUserListResponse | null>(fetchRaw, auth, `${MAG_USER}/getFriends`);
}

/** Read users by id, friends or not. The backend answers `null` if none exists. */
export async function magReadUsers(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    userIds: string[],
): Promise<IMagUserListResponse | null> {
    return magAuthedCall<IMagUserListResponse | null>(fetchRaw, auth, `${MAG_USER}/readUsers`, {
        userIds: userIds.map(Number),
    });
}

/** Look a user up by exact name. The backend answers `null` if there is none. */
export async function magFindUser(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    username: string,
): Promise<IMagUserResponse | null> {
    return magAuthedCall<IMagUserResponse | null>(fetchRaw, auth, `${MAG_USER}/findUser`, {
        username,
    });
}

export async function magAddFriend(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    friendId: string,
): Promise<IMagUserResponse> {
    return magAuthedCall<IMagUserResponse>(fetchRaw, auth, `${MAG_USER}/addFriend`, {
        friendIdToAdd: Number(friendId),
    });
}

export async function magRemoveFriend(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    friendId: string,
): Promise<IMagUserResponse> {
    return magAuthedCall<IMagUserResponse>(fetchRaw, auth, `${MAG_USER}/removeFriend`, {
        friendIdToRemove: Number(friendId),
    });
}

// ---------------------------------------------------------------------------
// Statistics  (account endpoints)
// ---------------------------------------------------------------------------

export async function magGetPlayerStatistics(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    queryUserId: string,
): Promise<IMagPlayerStatistics> {
    return magAuthedCall<IMagPlayerStatistics>(fetchRaw, auth, `${MAG_USER}/getPlayerStatistics`, {
        queryUserId: Number(queryUserId),
    });
}

export async function magGetFriendStatistics(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<IMagFriendStatisticsResponse | null> {
    return magAuthedCall<IMagFriendStatisticsResponse | null>(
        fetchRaw,
        auth,
        `${MAG_USER}/getFriendStatistics`,
    );
}

// ---------------------------------------------------------------------------
// Quizzes — the modern async "game" unit  (account endpoints)
// ---------------------------------------------------------------------------

/**
 * List the player's quizzes. With `onlyActiveQuizzes` the server returns only
 * quizzes that are currently running (relative to `clientTime`); without it,
 * past ones are included as well.
 */
export async function magGetQuizzes(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    onlyActiveQuizzes: boolean,
): Promise<IMagQuizzesResponse> {
    return magAuthedCall<IMagQuizzesResponse>(fetchRaw, auth, `${MAG_USER}/getQuizzes`, {
        onlyActiveQuizzes,
        clientTime: new Date().toISOString(),
    });
}

/** Fetch a single quiz by id. The response reuses the `apiQuizzes` list shape. */
export async function magGetQuiz(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    quizId: string,
): Promise<IMagQuizzesResponse> {
    return magAuthedCall<IMagQuizzesResponse>(fetchRaw, auth, `${MAG_USER}/getQuiz`, { quizId });
}

/** Submit answers for a quiz (or give up). Returns the updated quiz. */
export async function magUploadQuizAnswers(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    quizId: string,
    answers: IMagQuizAnswerInput[],
    giveUp = false,
): Promise<IMagQuizzesResponse> {
    return magAuthedCall<IMagQuizzesResponse>(fetchRaw, auth, `${MAG_USER}/uploadQuizAnswers`, {
        quizId,
        giveUp: giveUp ? 'true' : 'false',
        answers,
    });
}

// ---------------------------------------------------------------------------
// Chat  (chatthread/* — per-opponent 1:1 threads)
// ---------------------------------------------------------------------------

/**
 * Create the 1:1 chat thread with `recipientUserIds` and post its first `message`
 * in one call. Game chat uses this per-opponent thread: it is keyed by the opponent,
 * not the game room. An existing thread is reused (`tryFindExistingThread: true`),
 * but the backend sends no push for this call: use {@link magSendChatMessage} there.
 */
export async function magStartChatThread(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    recipientUserIds: string[],
    message: string,
    system = false,
): Promise<IMagChatThread> {
    return magAuthedCall<IMagChatThread>(fetchRaw, auth, 'chatthread/startNewChatThread', {
        message,
        recipientUserIds: recipientUserIds.map(Number),
        tryFindExistingThread: true,
        system,
    });
}

/**
 * Post `message` to an existing chat thread. The other members get a push. Returns
 * the thread with its messages.
 */
export async function magSendChatMessage(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    chatThreadId: string,
    message: string,
): Promise<IMagChatThread> {
    return magAuthedCall<IMagChatThread>(fetchRaw, auth, 'chatthread/sendMessageToThread', {
        chatThreadId: Number(chatThreadId),
        message,
        system: false,
    });
}

/** The other member of a 1:1 chat thread; `null` for a group's or team's thread. */
export function magChatPartner(thread: IMagChatThreadStripped, myUserId: string): string | null {
    // The thread of a team with two members looks like a 1:1 thread otherwise.
    if (thread.type === MAG_CLAN_THREAD_TYPE) {
        return null;
    }
    const members = magAsList(thread.threadMemberUserIds).map(String);
    const others = members.filter(id => id !== String(myUserId));
    return members.length === 2 && others.length === 1 ? others[0] : null;
}

/** The messages of a thread that others sent and I haven't marked as read yet. */
export function magUnreadMessages(
    thread: IMagChatThread,
    myUserId: string,
): IMagChatThreadMessage[] {
    return magAsList(thread.messages).filter(
        m => m.seenByRequestingUser !== 'true' && String(m.senderUserId) !== String(myUserId),
    );
}

export async function magGetChatThread(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    chatThreadId: string,
): Promise<IMagChatThread> {
    return magAuthedCall<IMagChatThread>(fetchRaw, auth, 'chatthread/getChatThread', {
        chatThreadId: Number(chatThreadId),
    });
}

export async function magGetAllMyChatThreads(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<IMagChatThreadsResponse> {
    return magAuthedCall<IMagChatThreadsResponse>(
        fetchRaw,
        auth,
        'chatthread/getAllMyChatThreads',
        {},
    );
}

/** Mark all messages of a chat thread as seen (`chatthread/markThreadAsRead`). */
export async function magMarkThreadAsRead(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    chatThreadId: string,
): Promise<void> {
    await magAuthedCall<unknown>(fetchRaw, auth, 'chatthread/markThreadAsRead', {
        chatThreadId: Number(chatThreadId),
    });
}

// ---------------------------------------------------------------------------
// Teams  (clan/*)
// ---------------------------------------------------------------------------

/** The teams of the own user: at most one, normally. */
export async function magGetOwnClans(fetchRaw: MagRawFetch, auth: IMagAuth): Promise<IMagClan[]> {
    const res = await magAuthedCall<IMagPlayerClansResponse>(fetchRaw, auth, 'clan/playerClans', {
        readClansForUserId: Number(auth.userId),
    });
    return magAsList(res.result);
}

/**
 * Search teams by `name`: at most 20, by part of the name and regardless of case. With an
 * empty name these are random active teams with free places, others with every call.
 */
export async function magSearchClans(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    name: string,
): Promise<IMagClan[]> {
    const res = await magAuthedCall<IMagClanSearchResponse>(fetchRaw, auth, 'clan/search', {
        definitionName: MAG_CLAN_DEFINITION,
        clanId: 0,
        clanName: name || null,
        onlyClansWithOpenSeats: !name,
        searchExpressions: [
            // The language of the team
            { parameter: 'SEARCH_CRITERIA_A', operator: 'EQUALS', argument: auth.locale },
        ],
    });
    return magAsList(res?.result);
}

/** Any team by id. Others than the own one come without their dictionary. */
export async function magGetClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
): Promise<IMagClan> {
    const res = await magAuthedCall<IMagClanResponse>(fetchRaw, auth, 'clan/refresh', {
        clanId: Number(clanId),
    });
    return res.clan;
}

/** Join a team that is open to everybody. The chat has to be joined separately. */
export async function magJoinOpenClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, [
        { actionId: 'MembershipJoinOpenClan', argument: '' },
    ]);
}

/** Ask to join a team. It works even for a member of another team, but is refused then. */
export async function magRequestClanMembership(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, [
        { actionId: 'MembershipRequest', argument: '' },
    ]);
}

function magClanActionInvocations(actions: IMagClanAction[]): unknown[] {
    return actions.map(({ actionId, argument }) => ({ action: { actionId }, argument }));
}

/**
 * Change a team; returns it as it is afterwards. The actions run in order; if one is
 * refused, none is applied.
 */
async function magExecuteClanActions(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    actions: IMagClanAction[],
): Promise<IMagClan> {
    const res = await magAuthedCall<IMagClanResponse>(fetchRaw, auth, 'clan/execute', {
        clanId: Number(clanId),
        actionInvocations: magClanActionInvocations(actions),
    });
    return res.clan;
}

function magClanChangeActions({ name, publicDictionary, open }: IMagClanChanges): IMagClanAction[] {
    const actions: IMagClanAction[] = [];
    if (name != null) {
        actions.push({ actionId: 'ClanNameUpdate', argument: JSON.stringify({ name }) });
    }
    if (publicDictionary) {
        actions.push({
            actionId: 'PublicDictionaryUpdateAdditive',
            argument: JSON.stringify(publicDictionary),
        });
    }
    if (open != null) {
        actions.push({
            actionId: open ? 'MembershipIsOpen' : 'MembershipIsPrivate',
            argument: '',
        });
    }
    return actions;
}

/**
 * Change a team's name, look or openness. Only the captain can change everything. The
 * current name counts as taken, so don't give it.
 */
export async function magUpdateClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    changes: IMagClanChanges,
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, magClanChangeActions(changes));
}

/** Create a team with a chat; the own user becomes its captain. */
export async function magCreateClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    name: string,
    settings: Omit<IMagClanChanges, 'name'>,
): Promise<IMagClan> {
    const dictionary: IMagClanDictionary = { AutoKick: true, PostTaskCompletion: false };
    const res = await magAuthedCall<IMagClanResponse>(fetchRaw, auth, 'clan/createClan', {
        definitionName: MAG_CLAN_DEFINITION,
        clanName: name,
        actionInvocations: magClanActionInvocations([
            ...magClanChangeActions(settings),
            { actionId: 'ClanDictionaryUpdateAdditive', argument: JSON.stringify(dictionary) },
            { actionId: 'StandardChatCreate', argument: '' },
        ]),
    });
    return res.clan;
}

/** An action on the user with the given id. */
function magClanUserAction(actionId: string, userId: string): IMagClanAction {
    return { actionId, argument: JSON.stringify({ id: Number(userId) }) };
}

/** Join the chat of the own team. Being a member of the team is not enough to use it. */
export async function magJoinClanChat(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
): Promise<void> {
    await magExecuteClanActions(fetchRaw, auth, clanId, [
        magClanUserAction('StandardChatAddMember', auth.userId),
    ]);
}

/**
 * Leave a team and its chat, if it has one: former members could still read it. The
 * captain can't leave.
 */
export async function magLeaveClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    hasChat: boolean,
): Promise<void> {
    await magExecuteClanActions(fetchRaw, auth, clanId, [
        ...(hasChat ? [magClanUserAction('StandardChatRemoveMember', auth.userId)] : []),
        { actionId: 'MembershipLeave', argument: '' },
    ]);
}

/** Delete a team and its chat, if it has one. For a captain who is the only member. */
export async function magDeleteClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    hasChat: boolean,
): Promise<void> {
    if (hasChat) {
        await magExecuteClanActions(fetchRaw, auth, clanId, [
            { actionId: 'StandardChatDelete', argument: '' },
        ]);
    }
    await magAuthedCall<unknown>(fetchRaw, auth, 'clan/delete', { clanId: Number(clanId) });
}

/** Make another member the captain. Only the captain can do that. */
export async function magHandOverClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    userId: string,
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, [
        magClanUserAction('LeadershipHandover', userId),
    ]);
}

/** Make a member a moderator, or an ordinary member again. Only the captain can do that. */
export async function magSetClanModerator(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    userId: string,
    isModerator: boolean,
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, [
        magClanUserAction(isModerator ? 'ModeratorPromote' : 'ModeratorDemote', userId),
    ]);
}

/**
 * Remove a member from a team and its chat, if it has one. The captain can remove
 * everybody else, moderators only ordinary members.
 */
export async function magKickClanMember(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    userId: string,
    { isModerator, hasChat }: { isModerator: boolean; hasChat: boolean },
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, [
        // Moderators can't be removed.
        ...(isModerator ? [magClanUserAction('ModeratorDemote', userId)] : []),
        magClanUserAction('MembershipKickout', userId),
        ...(hasChat ? [magClanUserAction('StandardChatRemoveMember', userId)] : []),
    ]);
}

function magClanRequestAction(actionId: string, request: IMagClanRequestRef): IMagClanAction {
    return { actionId, argument: JSON.stringify(request) };
}

/** Accept a request to join a team and add the user to its chat, if it has one. */
export async function magApproveClanRequest(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    request: IMagClanRequestRef,
    hasChat: boolean,
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, [
        magClanRequestAction('MembershipRequestApprove', request),
        ...(hasChat ? [magClanUserAction('StandardChatAddMember', String(request.requestee))] : []),
    ]);
}

export async function magDenyClanRequest(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    request: IMagClanRequestRef,
): Promise<IMagClan> {
    return magExecuteClanActions(fetchRaw, auth, clanId, [
        magClanRequestAction('MembershipRequestDeny', request),
    ]);
}

/** Withdraw the own request to join a team. */
export async function magCancelClanRequest(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    request: IMagClanRequestRef,
): Promise<void> {
    await magExecuteClanActions(fetchRaw, auth, clanId, [
        magClanRequestAction('MembershipRequestCancel', request),
    ]);
}

/** The invites the own user received, and those to their team (also by other members). */
export async function magGetClanInvites(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<IMagClanInvite[]> {
    const res = await magAuthedCall<IMagClanInvitesResponse>(
        fetchRaw,
        auth,
        'clan/invite/list',
        {},
    );
    return magAsList(res.invites);
}

/** Invite a user to the own team. Every member can do that. */
export async function magInviteToClan(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    inviteeId: string,
): Promise<void> {
    await magAuthedCall<unknown>(fetchRaw, auth, 'clan/invite/player', {
        clanId: Number(clanId),
        inviteeId: Number(inviteeId),
    });
}

/**
 * Withdraw an invite to the own team, also one that another member sent. Succeeds without
 * such an invite, too.
 */
export async function magWithdrawClanInvite(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    inviterId: string,
    inviteeId: string,
): Promise<void> {
    await magAuthedCall<unknown>(fetchRaw, auth, 'clan/invite/remove', {
        clanId: Number(clanId),
        inviterId: Number(inviterId),
        inviteeId: Number(inviteeId),
    });
}

function magReceivedInvite(
    auth: IMagAuth,
    clanId: string,
    inviterId: string,
): Record<string, unknown> {
    return {
        clanId: Number(clanId),
        inviterId: Number(inviterId),
        inviteeId: Number(auth.userId),
    };
}

/**
 * Join a team by a received invite; returns the team. That works even for a member of
 * another team, who is then in both. The chat has to be joined separately.
 */
export async function magAcceptClanInvite(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    inviterId: string,
): Promise<IMagClan> {
    const res = await magAuthedCall<IMagClanResponse>(
        fetchRaw,
        auth,
        'clan/invite/accept',
        magReceivedInvite(auth, clanId, inviterId),
    );
    return res.clan;
}

export async function magDeclineClanInvite(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    inviterId: string,
): Promise<void> {
    await magAuthedCall<unknown>(
        fetchRaw,
        auth,
        'clan/invite/decline',
        magReceivedInvite(auth, clanId, inviterId),
    );
}

/**
 * Mark the own user as active in their team. Nothing else does, and teams can remove
 * inactive members.
 */
export async function magUpdateClanLastSeen(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
): Promise<void> {
    await magExecuteClanActions(fetchRaw, auth, clanId, [
        { actionId: 'MembershipUpdateLastSeen', argument: '' },
    ]);
}

/** Set entries of the team's dictionary; `entries` is a serialized JSON object. */
export async function magUpdateClanDictionary(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    clanId: string,
    entries: string,
): Promise<void> {
    await magExecuteClanActions(fetchRaw, auth, clanId, [
        { actionId: 'ClanDictionaryUpdateAdditive', argument: entries },
    ]);
}

// ---------------------------------------------------------------------------
// Multiplayer games — matchmaking, rooms and play (nqd_engine_v2)
// ---------------------------------------------------------------------------
//
// The classic 1v1 game runs on the multiplayer engine. Lifecycle:
//   createRoom (friend) / startMatchmaking (random)  -> a room
//   joinRoom / declineRoomInvite                     -> accept or decline
//   invokeEngineCommands                             -> play (join_game ->
//                                                       select_category ->
//                                                       submit_answers / resign)
//   refresh                                          -> list rooms + invites
// createRoom/startMatchmaking require the classic engine's client parameters:
// the ranking namespace and locale must be set to the account's Quiz locale
// (`xx_XX`), otherwise the backend rejects with "ranking namespace must be set
// to 'xx_XX' locale in QD".

/** Normalize a single-or-array response field into an array. */
export function magAsList<T>(value: T | T[] | null | undefined): T[] {
    if (value == null) {
        return [];
    }
    return Array.isArray(value) ? value : [value];
}

/**
 * The classic 1v1 game rooms of a refresh. A received invite's room is also
 * delivered in `rooms`; it is returned once, as the invite (with its inviter),
 * so callers always see who invited them.
 */
export function magClassicGameRooms(
    refresh: IMagMultiplayerRefreshResponse,
): IMagClassicGameRoom[] {
    const invites = magAsList(refresh.receivedInvites)
        .filter(invite => invite.room?.gameType === MAG_CLASSIC_GAME_TYPE)
        .map(invite => ({ room: invite.room, inviter: invite.inviter }));
    const invitedRoomIds = new Set(invites.map(invite => invite.room.id));
    const rooms = magAsList(refresh.rooms)
        .filter(room => room.gameType === MAG_CLASSIC_GAME_TYPE && !invitedRoomIds.has(room.id))
        .map(room => ({ room }));
    return [...rooms, ...invites];
}

/** What we read of a user's public profile. */
interface IMagPublicProfile {
    CosmeticsPublicData?: {
        AvatarData?: { Components?: IMagAvatarComponent[] } | null;
    } | null;
    /** `requestTeamId` is the team the user asked to join, 0 for none. */
    TeamInfo?: { invitesDisabled?: boolean; requestTeamId?: number } | null;
}

/**
 * Parse a public profile: a user's `publicUserState` or a room participant's
 * `publicWriteState`, which both carry it serialized. `null` if there is none.
 */
function magPublicProfile(
    state: IMagPublicUserState | string | null | undefined,
): IMagPublicProfile | null {
    const json = typeof state === 'object' && state != null ? state.readWriteState : state;
    if (!json || !json.startsWith('{')) {
        return null;
    }
    try {
        return JSON.parse(json) as IMagPublicProfile;
    } catch {
        return null;
    }
}

/** The composed avatar from a public profile. `null` if there is none. */
export function magAvatarParts(
    state: IMagPublicUserState | string | null | undefined,
): IMagAvatarComponent[] | null {
    const components = magPublicProfile(state)?.CosmeticsPublicData?.AvatarData?.Components;
    return components && components.length > 0 ? components : null;
}

/** The team a user asked to join according to their public profile, if any. */
export function magRequestedClanId(
    state: IMagPublicUserState | string | null | undefined,
): string | null {
    const id = magPublicProfile(state)?.TeamInfo?.requestTeamId;
    return id ? String(id) : null;
}

/** Whether a user has turned off invites to teams in their public profile. */
export function magRefusesClanInvites(
    state: IMagPublicUserState | string | null | undefined,
): boolean {
    return magPublicProfile(state)?.TeamInfo?.invitesDisabled === true;
}

// ---------------------------------------------------------------------------
// Game settings  (game/common/settings)
// ---------------------------------------------------------------------------

/**
 * The general game settings (`game/common/settings`, no login). The response is
 * large (~2 MB uncompressed), so callers should cache the result.
 */
export async function magGetSettings(fetchRaw: MagRawFetch, locale: string): Promise<IMagSettings> {
    const envelope = magBaseEnvelope(locale);
    envelope.country = magCountryForLocale(locale);
    envelope.quizDuelLocale = locale;
    const res = await magCall<IMagSettingsResponse>(fetchRaw, 'game/common/settings', envelope);
    if (!res.properties) {
        throw new Error('No game settings found');
    }
    return {
        ...res,
        properties: Object.fromEntries(
            res.properties.map(({ key, value }) => [key, JSON.parse(value) as unknown]),
        ),
    };
}

// ---------------------------------------------------------------------------
// Bots
// ---------------------------------------------------------------------------

export function magIsBot(p: IMagRoomParticipant): boolean {
    return p.participantType === 'bot';
}

/** A bot's name in the given locale, else in the same language, else in English. */
function magBotName(p: IMagRoomParticipant, locale: string): string | undefined {
    const names = magAsList(p.localizedNames);
    const wanted = locale.toLowerCase();
    const match =
        names.find(n => n.key === wanted) ??
        names.find(n => n.key.startsWith(wanted.slice(0, 2))) ??
        names.find(n => n.key.startsWith('en')) ??
        names[0];
    return match?.value;
}

function magPlayer(p: IMagRoomParticipant, locale: string, botAvatars: MagBotAvatars): IMagPlayer {
    if (magIsBot(p)) {
        const userId = String(p.userId ?? '');
        const name = magBotName(p, locale);
        return {
            userId,
            // Mark bots, so they are not mistaken for human players.
            name: name ? `${name} (bot)` : 'Bot',
            avatarCode: botAvatars[userId]?.avatarCode ?? '',
            avatarParts: botAvatars[userId]?.avatarParts ?? null,
            active: p.type !== 'inactive',
            isBot: true,
        };
    }
    const meta = (key: string): string | undefined => p.metadata?.find(m => m.key === key)?.value;
    return {
        userId: String(p.userId ?? ''),
        // `metadata.username` is the full display name (incl. emoji);
        // `usernameForTag`/`username` are the plain / digit-tagged variants.
        name: meta('username') ?? p.usernameForTag ?? p.username ?? '',
        avatarCode: meta('avatarCode') ?? '',
        avatarParts: magAvatarParts(p.publicWriteState),
        active: p.type !== 'inactive',
        isBot: false,
    };
}

/**
 * Resolve both sides of a room. For a received invite pass its `inviter`: that
 * is the opponent even before they show up among the room's participants.
 * Bots not in `botAvatars` get no avatar.
 */
export function magRoomPlayers(
    room: IMagMultiplayerRoom,
    auth: IMagAuth,
    inviter?: IMagRoomParticipant,
    botAvatars: MagBotAvatars = {},
): IMagRoomPlayers {
    const toPlayer = (p: IMagRoomParticipant): IMagPlayer => magPlayer(p, auth.locale, botAvatars);
    const everyone = [...magAsList(room.participants), ...magAsList(room.participantHistory)];
    const mine = everyone.find(p => String(p.userId) === String(auth.userId));
    const other = inviter ?? everyone.find(p => String(p.userId) !== String(auth.userId));
    const opponent = other ? toPlayer(other) : undefined;
    if (opponent && inviter) {
        // The inviter entry may lack the `type`; take it from the room if present.
        const inRoom = everyone.find(p => String(p.userId) === opponent.userId);
        opponent.active = inRoom ? inRoom.type !== 'inactive' : true;
    }
    return { me: mine ? toPlayer(mine) : undefined, opponent };
}

/**
 * Parse a room's `gameState.json` (a serialized JSON string) into the typed
 * engine state. Returns an empty object if absent or unparseable.
 */
export function magParseGameState(room: IMagMultiplayerRoom): IMagParsedGameState {
    const json = room.gameState?.json;
    if (!json) {
        return {};
    }
    try {
        return JSON.parse(json) as IMagParsedGameState;
    } catch {
        return {};
    }
}

// Engine-command `command` names.
const MAG_CMD_JOIN_GAME = 'join_game';
const MAG_CMD_INVITE = 'invite_to_game';
const MAG_CMD_DECLINE_INVITE = 'decline_invite';
/** The `participantUserId` of commands issued by the backend itself. */
const MAG_BACKEND_USER_ID = -1;
const MAG_CMD_SELECT_CATEGORY = 'select_category';
const MAG_CMD_SUBMIT_ANSWERS = 'submit_answers';
const MAG_CMD_RESIGN = 'resign';
/** The backend ended the game because the player on turn took too long. */
const MAG_CMD_TIMEOUT_ROUND = 'timeout_round';
/** The backend noted that the player on turn hasn't played for a day. */
const MAG_CMD_TURN_REMINDER = 'your_turn_reminder';

/** An engine command with a structured payload (sent as a JSON string). */
function magCommand(command: string, payload?: Record<string, unknown>): IMagEngineCommand {
    return payload == null ? { command } : { command, dictionaryPayload: JSON.stringify(payload) };
}

/**
 * The game client parameters of a friend game. `rankingNamespace`, `poolId` and
 * `locale` are all the account's Quiz locale.
 */
function magClassicInviteClientParameters(locale: string): { key: string; value: string }[] {
    return [
        { key: 'difficultyMin', value: '0' },
        { key: 'difficultyMax', value: '100' },
        { key: 'locale', value: locale },
        { key: 'imageQuestionsPercentage', value: MAG_IMAGE_QUESTION_PERCENT },
        { key: 'rankingNamespace', value: locale },
        { key: 'poolId', value: locale },
    ];
}

/**
 * Invite a friend to a new classic 1v1 game (`multiplayer/createRoom`).
 * `friendUserId` is the opponent's MAG user id. The inviter joins the engine and
 * records the invite (`join_game` + `invite_to_game`) in the same call. Returns
 * the created room.
 *
 * To have a bot invite the own user pass the own id as `friendUserId` and the
 * bot's as `inviterUserId`. The backend does not prevent duplicate invites.
 */
export async function magInviteFriendToGame(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    friendUserId: string,
    inviterUserId = auth.userId,
): Promise<IMagRoomResponse> {
    return magAuthedCall<IMagRoomResponse>(fetchRaw, auth, 'multiplayer/createRoom', {
        participantId: Number(inviterUserId),
        roomTemplateName: MAG_CLASSIC_ROOM_TEMPLATE,
        invitees: [Number(friendUserId)],
        initEngineParameters: { clientParameters: magClassicInviteClientParameters(auth.locale) },
        commands: [
            magCommand(MAG_CMD_JOIN_GAME),
            magCommand(MAG_CMD_INVITE, { invitee: Number(friendUserId) }),
        ],
        matchAlreadyInvited: false,
    });
}

/** Who a random game is matched against. */
export type MagRandomOpponent = 'human' | 'bot';

/**
 * The matchmaker client parameters for a classic game. `rankingNamespace`,
 * `poolId` and `locale` are all the account's Quiz locale.
 *
 * Human vs. bot is decided only by the last two keys: a bot game adds
 * `matchBotAfterSeconds="1"` + `botDirect="true"`, a human game adds neither.
 * (`matchBotAfterSeconds` alone, >= 1, would mean "fall back to a bot after n
 * seconds".)
 */
function magClassicMatchmakingClientParameters(
    locale: string,
    opponent: MagRandomOpponent,
): { key: string; value: string }[] {
    const params = [
        { key: 'difficultyMin', value: '0' },
        { key: 'difficultyMax', value: '100' },
        { key: 'locale', value: locale },
        { key: 'chanceToGetImageQuestion', value: MAG_IMAGE_QUESTION_PERCENT },
        { key: 'rankingNamespace', value: locale },
        { key: 'poolId', value: locale },
        { key: 'rankingTemplateName', value: MAG_CLASSIC_RANKING_TEMPLATE },
    ];
    if (opponent === 'bot') {
        params.push(
            { key: 'matchBotAfterSeconds', value: '1' },
            { key: 'botDirect', value: 'true' },
        );
    }
    return params;
}

/**
 * Start a new classic 1v1 game against a random opponent
 * (`multiplayer/startMatchmaking`).
 *
 * For `human` the server's random matchmaker
 * (`new_match_server_random_matchmaker`) either puts you into a room that a
 * waiting human already opened (they often have played round 0 already), or
 * opens a new room where you play first and a human joins later. For `bot` a
 * room against a bot is created right away.
 *
 * The request carries a `join_game` command, so you are already an engine
 * participant in the returned room. A finished match returns
 * `status: 'done'` + `roomId` + the room in `updatedRooms` (one room or a list).
 */
export async function magStartRandomGame(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    opponent: MagRandomOpponent,
): Promise<IMagMatchmakingResponse> {
    return magAuthedCall<IMagMatchmakingResponse>(fetchRaw, auth, 'multiplayer/startMatchmaking', {
        participantId: Number(auth.userId),
        matchmakerTemplateName: MAG_CLASSIC_MATCHMAKING_TEMPLATE,
        matchmakerParameters: {
            clientParameters: magClassicMatchmakingClientParameters(auth.locale, opponent),
            commands: [magCommand(MAG_CMD_JOIN_GAME)],
        },
    });
}

/**
 * List the player's active game rooms and pending invites
 * (`multiplayer/refresh`). This is the modern "ongoing games" list.
 */
export async function magRefreshGames(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
): Promise<IMagMultiplayerRefreshResponse> {
    return magAuthedCall<IMagMultiplayerRefreshResponse>(fetchRaw, auth, 'multiplayer/refresh', {
        roomCacheEntries: [],
        clanIds: [],
    });
}

/**
 * Accept a received game invite (`multiplayer/joinRoom`). Joins the room and the
 * engine (`join_game`) in one call. Returns the updated room.
 */
export async function magAcceptRoomInvite(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    roomId: string,
): Promise<IMagRoomResponse> {
    return magAuthedCall<IMagRoomResponse>(fetchRaw, auth, 'multiplayer/joinRoom', {
        roomId,
        commands: [magCommand(MAG_CMD_JOIN_GAME)],
    });
}

/**
 * Decline a received game invite (`multiplayer/declineRoomInvite`), recording
 * the decline in the engine (`decline_invite`).
 */
export async function magDeclineRoomInvite(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    roomId: string,
    inviterUserId: string,
): Promise<IMagRoomResponse> {
    return magAuthedCall<IMagRoomResponse>(fetchRaw, auth, 'multiplayer/declineRoomInvite', {
        roomId,
        inviterUserId: Number(inviterUserId),
        commands: [magCommand(MAG_CMD_DECLINE_INVITE)],
    });
}

/**
 * Leave / cancel a room (`multiplayer/leaveRoom`). Used to withdraw a sent
 * invite or abandon a room before the game has started. Unlike a `resign`
 * engine command this does not require the caller to be an engine participant,
 * so it works for a pending invite (which has no participants yet).
 */
export async function magLeaveRoom(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    roomId: string,
): Promise<IMagRoomResponse> {
    return magAuthedCall<IMagRoomResponse>(fetchRaw, auth, 'multiplayer/leaveRoom', {
        roomId,
        commands: [],
    });
}

/**
 * Invoke one or more engine commands on a room
 * (`multiplayer/invokeEngineCommands`). `participantId` is the player the
 * commands count for: the own user, or the bot in a game against one. Returns
 * the updated room.
 */
async function magInvokeEngineCommands(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    roomId: string,
    commands: IMagEngineCommand[],
    participantId = auth.userId,
): Promise<IMagRoomResponse> {
    return magAuthedCall<IMagRoomResponse>(fetchRaw, auth, 'multiplayer/invokeEngineCommands', {
        participantId: Number(participantId),
        userId: Number(auth.userId),
        roomId,
        commands,
    });
}

/**
 * The current state of a room we joined. The rooms of a `refresh` can stay outdated
 * for hours, while the engine always answers with the state it plays on. No commands
 * are sent, so nothing changes.
 */
export async function magLoadCurrentRoom(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    roomId: string,
): Promise<IMagRoomResponse> {
    return magInvokeEngineCommands(fetchRaw, auth, roomId, []);
}

// --- Gameplay command helpers ----------------------------------------------

/**
 * A classic game's play, digested from the room's engine state (`gameState` +
 * `commandInvocationStack`) into plain per-round facts. Reading the engine's
 * command names and payload layout is kept inside this module so callers never
 * need to know them.
 */
export interface IMagGamePlayState {
    /** The game's rounds (3 categories × 3 questions each), ordered by index. */
    rounds: IMagGameRound[];
    /** Total rounds in the game (server parameter; classic = 6). */
    totalRounds: number;
    /** Questions per category/round (server parameter; classic = 3). */
    questionsPerRound: number;
    /** roundIndex -> chosen categoryId (only rounds whose category was picked). */
    chosenCategoryIdByRound: Map<number, number>;
    /** roundIndex -> my answer option indices (0 = correct). */
    myAnswersByRound: Map<number, number[]>;
    /** roundIndex -> the opponent's answer option indices. */
    opponentAnswersByRound: Map<number, number[]>;
    /** Whether I have already issued the `join_game` command. */
    iJoined: boolean;
    /** The user id that sent the game invite; `null` for a matchmaking game. */
    invitedByUserId: string | null;
    /** The user id that chose round 0's category (the game's first mover). */
    firstMoverUserId: string | null;
    /** The user id that resigned, if any. */
    resignedByUserId: string | null;
    /** The user id that declined the invite, if any. */
    declinedByUserId: string | null;
    /** The room has ended (finished normally, resigned or timed out). */
    roomFinished: boolean;
    /** When a player last did something, in ms since the epoch; `null` if unknown. */
    lastPlayerActionAt: number | null;
    /** The game ended because the player on turn took too long. */
    timedOut: boolean;
    /**
     * When the backend reminded the player on turn, in ms since the epoch; `null`
     * if it hasn't since the last move.
     */
    turnReminderAt: number | null;
}

/**
 * Digest a room's engine state into a {@link IMagGamePlayState}. Parses the
 * recorded command stack (join_game / select_category / submit_answers / resign)
 * once so callers can work with per-round categories and answers.
 */
export function magReadGamePlayState(
    room: IMagMultiplayerRoom,
    myUserId: string,
): IMagGamePlayState {
    const gs = magParseGameState(room);
    const rounds = [...(gs.dictionaryState?.rounds ?? [])].sort(
        (a, b) => a.roundIndex - b.roundIndex,
    );
    const invocations = gs.commandInvocationStack?.invocations ?? [];
    const params = gs.gameMetadata?.serverParameters ?? {};
    const totalRounds = Number(params.roundsInGame) || 6;
    const questionsPerRound = Number(params.questionsPerCategory) || 3;

    const chosenCategoryIdByRound = new Map<number, number>();
    const myAnswersByRound = new Map<number, number[]>();
    const opponentAnswersByRound = new Map<number, number[]>();
    let iJoined = false;
    let invitedByUserId: string | null = null;
    let firstMoverUserId: string | null = null;
    let resignedByUserId: string | null = null;
    let declinedByUserId: string | null = null;
    let lastPlayerActionAt: number | null = null;
    let timedOut = false;
    let turnReminderAt: number | null = null;

    for (const inv of invocations) {
        // The backend adds commands of its own, e.g. a turn reminder.
        if (inv.participantUserId !== MAG_BACKEND_USER_ID && inv.utcTimeInMilliSeconds != null) {
            lastPlayerActionAt = Math.max(lastPlayerActionAt ?? 0, inv.utcTimeInMilliSeconds);
        }
        // Identify the player by `participantId`: a bot's commands are sent by the
        // human's client and carry the human's id as `participantUserId`.
        const playerId = String(inv.participantId);
        const mine = playerId === String(myUserId);
        const payload = inv.dictionaryPayload;
        switch (inv.command) {
            case MAG_CMD_JOIN_GAME:
                if (mine) {
                    iJoined = true;
                }
                break;
            case MAG_CMD_INVITE:
                invitedByUserId = playerId;
                break;
            case MAG_CMD_SELECT_CATEGORY:
                if (payload && 'categoryId' in payload) {
                    chosenCategoryIdByRound.set(payload.roundIndex, payload.categoryId);
                    if (payload.roundIndex === 0) {
                        firstMoverUserId = playerId;
                    }
                }
                break;
            case MAG_CMD_SUBMIT_ANSWERS:
                if (payload && 'answers' in payload) {
                    const values = payload.answers.map(a => a.answer);
                    (mine ? myAnswersByRound : opponentAnswersByRound).set(
                        payload.roundIndex,
                        values,
                    );
                }
                break;
            case MAG_CMD_RESIGN:
                resignedByUserId = playerId;
                break;
            case MAG_CMD_DECLINE_INVITE:
                declinedByUserId = playerId;
                break;
            case MAG_CMD_TIMEOUT_ROUND:
                timedOut = true;
                break;
            case MAG_CMD_TURN_REMINDER:
                turnReminderAt = inv.utcTimeInMilliSeconds ?? null;
                break;
        }
    }

    return {
        rounds,
        totalRounds,
        questionsPerRound,
        chosenCategoryIdByRound,
        myAnswersByRound,
        opponentAnswersByRound,
        iJoined,
        invitedByUserId,
        firstMoverUserId,
        resignedByUserId,
        declinedByUserId,
        // `closed` only marks a private 2-player room and is the normal status
        // of an in-progress game; `finished` is the only end status.
        roomFinished: room.roomStatus === 'finished',
        lastPlayerActionAt,
        timedOut,
        turnReminderAt:
            turnReminderAt != null && turnReminderAt > (lastPlayerActionAt ?? 0)
                ? turnReminderAt
                : null,
    };
}

/**
 * Play a classic turn: submit the *cumulative* `answers` for every round not yet
 * submitted. A single turn can cover two rounds — the round the opponent started
 * (a catch-up round whose category is already chosen) plus a new round the player
 * starts. `newRoundCategoryIndex` (0–2) picks the category for any round whose
 * category has not been chosen yet. Issues `join_game` first if needed and sends
 * all commands in one `invokeEngineCommands` call. Returns the updated room.
 *
 * To play a bot's turn pass its id as `botUserId`; `answers` are then the bot's.
 */
export async function magPlayRounds(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    room: IMagMultiplayerRoom,
    newRoundCategoryIndex: number,
    answers: number[],
    botUserId?: string,
): Promise<IMagRoomResponse> {
    const state = magReadGamePlayState(room, botUserId ?? auth.userId);
    const firstRound = state.myAnswersByRound.size;
    const playedRounds = Math.floor(answers.length / state.questionsPerRound);

    const commands: IMagEngineCommand[] = [];
    // Bots play without joining.
    if (!state.iJoined && botUserId == null) {
        commands.push(magCommand(MAG_CMD_JOIN_GAME));
    }

    for (let roundIndex = firstRound; roundIndex < playedRounds; roundIndex++) {
        const round = state.rounds.find(r => r.roundIndex === roundIndex);
        if (!round) {
            throw new MagError(0, `Round ${roundIndex} not available`, '');
        }
        const roundAnswers = answers.slice(
            roundIndex * state.questionsPerRound,
            (roundIndex + 1) * state.questionsPerRound,
        );
        // A catch-up round already has its category; a new round uses the picked one.
        const existingCategoryId = state.chosenCategoryIdByRound.get(roundIndex);
        const categoryId =
            existingCategoryId ??
            round.categories[newRoundCategoryIndex]?.id ??
            round.categories[0].id;
        const category = round.categories.find(c => c.id === categoryId) ?? round.categories[0];
        const questionIds = category.questions.slice(0, state.questionsPerRound).map(q => q.id);

        if (existingCategoryId == null) {
            commands.push(magCommand(MAG_CMD_SELECT_CATEGORY, { roundIndex, categoryId }));
        }
        commands.push(
            magCommand(MAG_CMD_SUBMIT_ANSWERS, {
                roundIndex,
                answers: roundAnswers.map((answer, i) => ({
                    answer,
                    questionRevisionId: questionIds[i],
                })),
            }),
        );
    }

    return magInvokeEngineCommands(fetchRaw, auth, room.id, commands, botUserId);
}

/** Resign / give up a game (the `resign` command). */
export async function magGameResign(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    roomId: string,
): Promise<IMagRoomResponse> {
    return magInvokeEngineCommands(fetchRaw, auth, roomId, [magCommand(MAG_CMD_RESIGN)]);
}
