// Request/response models for the modern MAG/Davinci Quiz backend
// (api.prod.magbackend.se).
//
// See src/api/api-mag.ts.

// ---------------------------------------------------------------------------
// Auth / session
// ---------------------------------------------------------------------------

/** Credentials carried in every authenticated request envelope. */
export interface IMagAuth {
    userId: string;
    session: string;
    /** Account region, e.g. `de_DE`; also used as `quizDuelLocale`/`country`. */
    locale: string;
}

export interface IMagPlayedApplication {
    applicationId: string;
    applicationName: string;
}

/** Response of `login` and `create`. */
export interface IMagSessionUser {
    userId: string;
    session: string;
    username?: string;
    email?: string;
    locale: string;
    rating: string;
    isPremiumUser: string;
    avatarCode?: string;
    davinciTags?: string[];
    playedApplications?: IMagPlayedApplication[];
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

/** One part of a composed avatar: component type, component and color names. */
export interface IMagAvatarComponent {
    tID: string;
    iID: string;
    /** Empty or `null` when the part keeps its own colors. */
    cID: string | null;
}

/** `publicUserState` of a user: `readWriteState` is the serialized public profile. */
export interface IMagPublicUserState {
    readWriteState?: string;
}

/** `userstate/readUserState2` / `userstate/writeUserState2`. */
export interface IMagUserStateResponse {
    requestedUserId: string;
    userStateType: string;
    userStateNamespace?: string | null;
    /** The serialized state; absent if the user has none of this type yet. */
    userStateData?: string;
}

export interface IMagUser {
    userId: string;
    username?: string;
    rating: string;
    score: string;
    avatarCode?: string;
    email?: string;
    locale?: string;
    publicUserState: IMagPublicUserState | string | null;
}

/** `getFriends`, `readUsers`, `globalTopList`, `friendsTopList`. */
export interface IMagUserListResponse {
    // Single-or-array: a list with exactly one user arrives as a bare object.
    apiUserList: IMagUser | IMagUser[];
}

/** `findUser`, `addFriend`, `removeFriend`, `updateUser`. */
export interface IMagUserResponse {
    apiUser: IMagUser;
}

/** `forgotPassword`: the backend emails a reset and echoes ids. */
export interface IMagForgotPasswordResponse {
    id?: string;
    token?: string;
    userId?: string;
}

/** Fields accepted by `updateUser` (all optional). */
export interface IMagUpdateUserFields {
    username?: string;
    email?: string;
    password?: string;
    avatarCode?: string;
    facebookId?: string;
    facebookAccessToken?: string;
}

// ---------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------

export interface IMagCategorySuccessRatio {
    categoryId: string;
    categoryName: string;
    ratio: string;
}

/** `getPlayerStatistics`. */
export interface IMagPlayerStatistics {
    numberOfGamesPlayed: string;
    numberOfGamesWon: string;
    numberOfGamesLost: string;
    numberOfGamesTied: string;
    numberOfPerfectGames: string;
    numberOfQuestionsAnswered: string;
    numberOfQuestionsCorrect: string;
    numberOfUsers: string;
    rank: string;
    rating: string;
    // Single-or-array: one played category arrives as a bare object.
    playerCategoryStatistics: IMagCategorySuccessRatio | IMagCategorySuccessRatio[];
    publicUserState: unknown;
}

export interface IMagFriendStatistics {
    userId: string;
    username?: string;
    avatarCode?: string;
    gamesWon: string;
    gamesLost: string;
    /** Spelled `gamestied` (lower-case t) on the wire. */
    gamestied: string;
    publicUserState: IMagPublicUserState | string | null;
}

/** `getFriendStatistics`; `null` for a user who has none yet. */
export interface IMagFriendStatisticsResponse {
    // Single-or-array: one friend's stats arrive as a bare object.
    apiStatisticsResponse: IMagFriendStatistics | IMagFriendStatistics[];
}

// ---------------------------------------------------------------------------
// Quizzes — the modern async "game" unit
// ---------------------------------------------------------------------------

export interface IMagImage {
    resolution: string;
    url: string;
}

export interface IMagPublicationRange {
    lower: string;
    upper: string;
    bounds?: string;
}

export interface IMagQuestionStatistics {
    correctAnswerPercent: string;
    correctAnswerRatio: string;
    wrong1AnswerPercent: string;
    wrong2AnswerPercent: string;
    wrong3AnswerPercent: string;
}

/**
 * A question image as returned by `getQuizzes`/`getQuiz`: the resolution
 * variants live in a `uri` array (resolutions `LDPI`/`MDPI`/`HDPI`/`XDPI`).
 */
export interface IMagQuestionImage {
    center?: string;
    credit?: string;
    logo?: string;
    profilePic?: string;
    uri: IMagImage[];
}

export interface IMagQuestion {
    id: string;
    /** e.g. `TEXT`, `IMAGE`. */
    type: string;
    question: string;
    correct: string;
    wrong1: string;
    wrong2: string;
    wrong3: string;
    image?: IMagQuestionImage | null;
    questionStatistics?: IMagQuestionStatistics;
}

/** A single answer the client submits via `uploadQuizAnswers`. */
export interface IMagQuizAnswerInput {
    /** Index of the chosen answer (0 = correct). */
    answer: number;
    /** Seconds taken to answer. */
    time: number;
    timestamp: string;
}

/** A single stored answer as echoed back by the backend (values stringified). */
export interface IMagQuizAnswer {
    /** Index of the chosen answer (0 = correct), as a string. */
    answer: string;
    /** Seconds taken to answer, as a string. */
    elapsedTime: string;
    timestamp: string;
}

/** The player's own answer state attached to a quiz. */
export interface IMagQuizAnswers {
    quizId: string;
    giveUp: string;
    finishDate?: string;
    // Single-or-array: a quiz with exactly one recorded answer arrives as a bare object.
    answers?: IMagQuizAnswer | IMagQuizAnswer[];
}

export interface IMagQuiz {
    quizId: string;
    type: string;
    name: string;
    subName?: string;
    color?: string;
    numberOfPlayers?: string;
    ranking?: string;
    showUntil?: string;
    publicationDateRange?: IMagPublicationRange;
    cardImage?: IMagImage[];
    opponentName?: string;
    opponentAvatar?: IMagImage[];
    questions: IMagQuestion[];
    answers?: IMagQuizAnswers;
}

/** `getQuizzes`, `getQuiz` and `uploadQuizAnswers` all return this shape. */
export interface IMagQuizzesResponse {
    apiQuizzes: IMagQuiz[];
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

/**
 * Chat runs on the generic `chatthread` service: a persistent 1:1 thread per
 * opponent, NOT per game room. The legacy `*ChatMessages*`
 * endpoints are dead (unrouted → plain "internal error"). Field names below are
 * the wire names.
 */
export interface IMagChatThreadMessage {
    message: string;
    senderUserId: string;
    /** Epoch-millis, as a string (response uses `timeStamp`). */
    timeStamp: string;
    /** `"true"` once the requesting user marked the thread as read. */
    seenByRequestingUser?: string;
}

/**
 * A chat thread as returned by `startNewChatThread`/`sendMessageToThread`/
 * `getChatThread`. `messages` arrives single-or-array.
 */
export interface IMagChatThread {
    chatThreadId: string;
    lastUpdate?: string;
    type?: string;
    members?: string[];
    messages?: IMagChatThreadMessage | IMagChatThreadMessage[];
}

/** One entry of `getAllMyChatThreads` (single-or-array under `chatThreadsStripped`). */
export interface IMagChatThreadStripped {
    chatThreadId: string;
    /** Epoch-millis of the newest message, as a string. */
    lastUpdated?: string;
    threadMemberUserIds?: string[];
    /** `clan` for the chat of a team; absent for a 1:1 thread. */
    type?: string;
}

export interface IMagChatThreadsResponse {
    chatThreadsStripped?: IMagChatThreadStripped | IMagChatThreadStripped[];
}

// ---------------------------------------------------------------------------
// Teams (called clans in the API)
// ---------------------------------------------------------------------------

export interface IMagClanMember {
    userId: string;
    /** The global account name; may be generated. */
    username: string;
    /** The Quiz name; may be empty. */
    qdUsername?: string;
    avatarCode?: string;
    /** The serialized public profile. */
    publicClientReadWriteState?: string;
    joinedClanUtcMs: string;
    lastActiveUtcMs: string;
}

/** Something that happened in a team; `message` is a serialized `{ [event]: details }`. */
export interface IMagClanEvent {
    message: string;
    senderUserId: string;
    timestamp: string;
}

export interface IMagClan {
    clanId: string;
    name: string;
    /** User id of the captain. */
    leader: string;
    /** User ids; absent if there are none. Single-or-array. */
    moderators?: string | string[];
    memberCount: string;
    maxMembers: string;
    /** `"true"` if everybody can join. */
    open: string;
    // Single-or-array: one member arrives as a bare object.
    members: IMagClanMember | IMagClanMember[];
    /** Serialized {@link IMagClanPublicDictionary}. */
    publicDictionary?: string;
    /** Serialized {@link IMagClanDictionary}; empty for non-members. */
    clanDictionary?: string;
    /** The team's events. The chat messages are in the chat thread instead. */
    chat?: { messages?: IMagClanEvent | IMagClanEvent[] };
    /** Pending requests to join the team. Single-or-array. */
    nonMemberActionList?: IMagClanRequest | IMagClanRequest[];
}

/** A user's request to join a team. */
export interface IMagClanRequest {
    type: string;
    argument?: string;
    requester: IMagClanMember;
}

/** Names a {@link IMagClanRequest} in an action that answers or withdraws it. */
export interface IMagClanRequestRef {
    type: string;
    /** User id of the requester. */
    requestee: number;
    argument: string;
}

/** `clan/execute`, `clan/invite/accept`: the changed team. */
export interface IMagClanResponse {
    clan: IMagClan;
}

export interface IMagClanInvite {
    clan: IMagClan;
    inviter: IMagClanMember;
    invitee: IMagClanMember;
    /** Epoch-millis, as a string. */
    expiresAt: string;
}

/** `clan/invite/list`; without `invites` if there are none. */
export interface IMagClanInvitesResponse {
    invites?: IMagClanInvite | IMagClanInvite[];
}

export interface IMagClanPublicDictionary {
    /** Locale of the team, e.g. `de_DE`. */
    Language?: string;
    Crest?: { iconId?: string; colorId?: string };
    /** Key of one of the predefined mottos, e.g. `teams_motto1`. */
    Motto?: string;
}

export interface IMagClanDictionary {
    /** Whether inactive members are removed. */
    AutoKick?: boolean;
    /** Whether finished tasks of team events are posted in the chat. */
    PostTaskCompletion?: boolean;
    /** Absent if the team has no chat. */
    __standardChatThreadId?: number;
    /** `<userId>_Username` and `<userId>_boost_ts`, among others. */
    [key: string]: unknown;
}

/** `clan/playerClans`; without `result` if the user is in no team. */
export interface IMagPlayerClansResponse {
    result?: IMagClan | IMagClan[];
}

/** `clan/search`; `null` if nothing was found. */
export type IMagClanSearchResponse = IMagPlayerClansResponse | null;

/** What to change of a team; everything that is not given stays as it is. */
export interface IMagClanChanges {
    name?: string;
    publicDictionary?: IMagClanPublicDictionary;
    open?: boolean;
}

/** One change to a team; `argument` is empty or serialized JSON. */
export interface IMagClanAction {
    actionId: string;
    argument: string;
}

/** The daily team boost. */
export interface IMagTeamBoostConfig {
    Enabled?: boolean;
    /** Start of the first boost day, `YYYY/MM/DD hh:mm` in UTC. */
    StartTime?: string;
    /** Length of a boost day, `days:hours:minutes:seconds`. */
    Duration?: string;
}

// ---------------------------------------------------------------------------
// Starting a game — multiplayer matchmaking / rooms (nqd_engine_v2)
// ---------------------------------------------------------------------------
//
// The modern classic 1v1 game is created through the multiplayer engine, not a
// classic REST "create_game". A random game is started via matchmaking; a game
// vs a friend via a room invite. Play then happens through the engine
// (join_game -> select_category -> submit_answers commands via
// multiplayer/invokeEngineCommands).

export interface IMagRoomParticipant {
    participantId?: string;
    userId?: string;
    status?: string;
    /** `active` / `inactive` (e.g. an opponent who never joined). */
    type?: string;
    /** Decorated name, e.g. `player#5313`. */
    username?: string;
    /** Plain name without the digit tag. */
    usernameForTag?: string;
    avatarId?: string;
    /** `{ key, value }` pairs; carries `username` and `avatarCode`. */
    metadata?: { key: string; value: string }[];
    /** Serialized public profile (same content as a user's `readWriteState`). */
    publicWriteState?: string;
    /** `user` / `bot`. Bots have negative user ids and carry no name or avatar fields. */
    participantType?: string;
    /** A bot's name per lowercase locale, e.g. `{ key: 'de_de', value: … }`. */
    localizedNames?: { key: string; value: string }[];
    [key: string]: unknown;
}

/**
 * The engine game state. `json` is a serialized JSON string holding the full
 * game (metadata, participant states and the `dictionaryState` with the quiz
 * rounds/categories/questions). Parse it with `JSON.parse` when play is needed.
 */
export interface IMagGameState {
    json: string;
}

/**
 * A multiplayer room (the modern classic 1v1 game container). Numeric fields
 * arrive as strings on the wire, matching the rest of the MAG responses.
 */
export interface IMagMultiplayerRoom {
    id: string;
    type: string;
    roomType?: string;
    roomStatus: string;
    status?: string;
    visibility?: string;
    gameId?: string;
    gameType?: string;
    userId?: string;
    participants?: IMagRoomParticipant[];
    participantHistory?: IMagRoomParticipant[];
    gameState?: IMagGameState;
    chatThreadId?: string | null;
    cacheKey?: string;
    cacheTimestamp?: string;
    createdInUtc?: string;
    lastUpdatedInUtc?: string;
    gameStateUpdatedTimestamp?: string;
    latestCommandInvocationTimestamp?: string;
}

/** `multiplayer/startMatchmaking` (random game). `status` is a `ClassicGameStatus`. */
export interface IMagMatchmakingResponse {
    status: string;
    roomId?: string;
    matchId?: string;
    updatedRooms?: IMagMultiplayerRoom | IMagMultiplayerRoom[];
    updatedMatches?: unknown[];
}

/** `multiplayer/createRoom` (invite a friend to a game). */
export interface IMagRoomResponse {
    room: IMagMultiplayerRoom;
}

// --- Parsed engine game state (the string in IMagGameState.json) -----------
//
// `IMagMultiplayerRoom.gameState.json` is a serialized JSON string; parse it
// with `magParseGameState` (api-mag.ts) into the shapes below. The classic
// game's play is recorded in `commandInvocationStack.invocations`.

/**
 * An IMAGE-type question's image inside the parsed engine game state. Unlike the
 * quiz shape ({@link IMagQuestionImage}), the resolution variants are flat
 * `url_*` fields. `null` for TEXT questions.
 */
export interface IMagGameQuestionImage {
    id?: number;
    credit?: string;
    is_logo?: boolean;
    url_ldpi?: string;
    url_mdpi?: string;
    url_hdpi?: string;
    url_xhdpi?: string;
}

export interface IMagGameQuestion {
    id: number;
    /** e.g. `TEXT`, `IMAGE`. */
    type: string;
    question: string;
    correct: string;
    wrong1: string;
    wrong2: string;
    wrong3: string;
    image?: IMagGameQuestionImage | null;
    explanation: string | null;
    statistics?: {
        percentCorrect?: number;
        correctCount?: number;
        wrong1Count?: number;
        wrong2Count?: number;
        wrong3Count?: number;
    } | null;
}

export interface IMagGameCategory {
    id: number;
    name: string;
    color: string;
    questions: IMagGameQuestion[];
}

export interface IMagGameRound {
    roundIndex: number;
    categories: IMagGameCategory[];
}

/** Payload of a `select_category` engine command. */
export interface IMagSelectCategoryPayload {
    roundIndex: number;
    categoryId: number;
    isReady?: boolean;
}

/** Payload of a `submit_answers` engine command. */
export interface IMagSubmitAnswersPayload {
    roundIndex: number;
    answers: { answer: number; questionRevisionId: number }[];
    isReady?: boolean;
}

/** One recorded engine command in `commandInvocationStack.invocations`. */
export interface IMagCommandInvocation {
    command: string;
    /**
     * The user whose client sent the command; for a bot's command the human
     * opponent, and -1 for a command of the backend itself.
     */
    participantUserId: number;
    /** The player the command counts for: a user id, or a bot's negative id. */
    participantId: number;
    dictionaryPayload: IMagSelectCategoryPayload | IMagSubmitAnswersPayload | null;
    bytePayload: string | null;
    utcTimeInMilliSeconds?: number;
}

/** The parsed engine game state (`IMagGameState.json`). */
export interface IMagParsedGameState {
    gameMetadata?: { serverParameters?: Record<string, string> };
    commandInvocationStack?: { invocations?: IMagCommandInvocation[] };
    dictionaryState?: { rounds?: IMagGameRound[] };
}

/** A pending game invite received from another player (`refresh.receivedInvites`). */
export interface IMagReceivedInvite {
    inviter: IMagRoomParticipant;
    room: IMagMultiplayerRoom;
}

/** `multiplayer/refresh`: the player's active rooms and pending invites. */
export interface IMagMultiplayerRefreshResponse {
    userId?: string;
    rooms?: IMagMultiplayerRoom | IMagMultiplayerRoom[];
    sentInvites?: unknown[];
    receivedInvites?: IMagReceivedInvite[] | IMagReceivedInvite;
}

/**
 * A classic 1v1 game room from a refresh, together with the inviter when it is
 * a received invite we have not accepted yet.
 */
export interface IMagClassicGameRoom {
    room: IMagMultiplayerRoom;
    inviter?: IMagRoomParticipant;
}

/** A bot's avatar: an image URL as `avatarCode`, or a composed avatar. */
export interface IMagBotAvatar {
    avatarCode: string;
    avatarParts: IMagAvatarComponent[] | null;
}

/** Bot avatars by the bot's (negative) user id. */
export type MagBotAvatars = Record<string, IMagBotAvatar>;

/** `game/common/settings`: the general game settings. Only the `properties` are typed. */
export interface IMagSettingsResponse {
    /** Named settings, each `value` a serialized JSON value. */
    properties?: { key: string; value: string }[];
}

/** {@link IMagSettingsResponse} with the values of the `properties` parsed, by name. */
export interface IMagSettings {
    properties: IMagSettingsProperties;
}

/** The game settings by name; only the ones used here are typed. */
export interface IMagSettingsProperties {
    BotsSettings?: IMagBotsSettings;
    ClassicGameConfig?: IMagClassicGameConfig;
    EventBotsSettings?: IMagEventBotsSettings;
    TeamBoostConfig?: IMagTeamBoostConfig;
    [name: string]: unknown;
}

/** The `ClassicGameConfig` property, as far as it is used here. */
export interface IMagClassicGameConfig {
    /**
     * Locales in which every round is submitted by itself. Elsewhere the rounds of
     * a turn are submitted together.
     */
    SubmitAnswersEveryRoundEnabledLocales?: string[];
}

/** The `BotsSettings` property or one of its overrides, as far as it is used here. */
export interface IMagBotsSettings {
    /** Names of the properties that override this one. */
    __overrides?: string[];
    /** Conditions an override applies under. */
    __filters?: { Locales?: string[]; [key: string]: unknown };
    Bots?: Record<string, IMagBotSettings>;
    PlayerWinChance?: number;
    BotBias?: number;
    /** The very first games of a player. */
    FtueGames?: IMagBotGameSettings;
    /** The games after the `FtueGames`. */
    FirstGames?: IMagBotGameSettings;
    /** The next game after `Amount` games in a row without a win. */
    LoseStreak?: IMagBotGameSettings;
}

/** Settings for some of the games against bots. */
export interface IMagBotGameSettings {
    Amount?: number;
    PlayerWinChance?: number;
    BotBias?: number;
}

/** The `EventBotsSettings` property, as far as it is used here. Dates are ISO strings. */
export interface IMagEventBotsSettings {
    Events?: {
        Enabled: boolean;
        EventId: number;
        BotId: number;
        StartDate: string;
        InviteTime: string;
        EndDate: string;
    }[];
}

export interface IMagBotSettings {
    AvatarCode?: string;
    /** The bot's public profile; the key is spelled either way. */
    state?: IMagBotState;
    State?: IMagBotState;
}

export interface IMagBotState {
    CosmeticsPublicData?: {
        AvatarData?: { Components?: IMagAvatarComponent[] } | null;
    } | null;
}

/** A player of a room, with the display name and avatar already resolved. */
export interface IMagPlayer {
    userId: string;
    name: string;
    avatarCode: string;
    /** The composed avatar, if the player has one. */
    avatarParts: IMagAvatarComponent[] | null;
    /** False for an opponent who never joined (an inactive account). */
    active: boolean;
    isBot: boolean;
}

/**
 * The two sides of a room from the caller's point of view. `opponent` is absent
 * in a random-matchmaking room nobody has been matched into yet.
 */
export interface IMagRoomPlayers {
    me?: IMagPlayer;
    opponent?: IMagPlayer;
}

/**
 * A single engine command in an `multiplayer/invokeEngineCommands` /
 * `joinRoom` / `leaveRoom` / etc. call. On the wire the payload is split into
 * `dictionaryPayload` (a serialized JSON string, for structured commands like
 * `select_category`/`submit_answers`) and `bytePayload` (base64, unused here).
 */
export interface IMagEngineCommand {
    command: string;
    dictionaryPayload?: string | null;
    bytePayload?: string | null;
}

/**
 * Responses of the room-mutating multiplayer calls (`invokeEngineCommands`,
 * `joinRoom`, `declineRoomInvite`) all wrap the updated room — reuse
 * {@link IMagRoomResponse}.
 */
