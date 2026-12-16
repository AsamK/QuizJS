import type { IApiAvatarPart } from '../../api/IApiAvatarPart';
import type { IApiBooleanResult } from '../../api/IApiBooleanResult';
import type { IApiGameResponse } from '../../api/IApiGameResponse';
import type { IApiGamesResponse } from '../../api/IApiGamesResponse';
import type { IApiGameStats } from '../../api/IApiGameStats';
import type { IApiPopup } from '../../api/IApiPopup';
import type { IApiQuiz } from '../../api/IApiQuiz';
import type { IApiQuizResponse } from '../../api/IApiQuizResponse';
import type { IApiSendMessageResponse } from '../../api/IApiSendMessageResponse';
import type { IApiStats } from '../../api/IApiStats';
import type {
    IApiTeamChatResponse,
    IApiTeamInvitesResponse,
    IApiTeamRequestResponse,
    IApiTeamResponse,
    IApiTeamSearchResponse,
} from '../../api/IApiTeam';
import type { IApiUser } from '../../api/IApiUser';
import type { IApiUserSearchResponse } from '../../api/IApiUserSearchResponse';
import type { AppAction } from '../interfaces/AppAction';
import type { IMessage } from '../interfaces/IMessage';

import { ActionType } from './requests.utils';

export const INITIAL_MESSAGES = 'INITIAL_MESSAGES';

export const initialMessages = (messages: IMessage[]): AppAction => ({
    messages,
    type: INITIAL_MESSAGES,
});

export const createUserAction = new ActionType<
    'CREATE_USER_REQUEST',
    'CREATE_USER_RESPONSE',
    'CREATE_USER_ERROR',
    { user: IApiUser },
    IApiPopup
>('CREATE_USER_REQUEST', 'CREATE_USER_RESPONSE', 'CREATE_USER_ERROR');

export const updateUserAction = new ActionType<
    'UPDATE_USER_REQUEST',
    'UPDATE_USER_RESPONSE',
    'UPDATE_USER_ERROR',
    { user: IApiUser },
    IApiPopup
>('UPDATE_USER_REQUEST', 'UPDATE_USER_RESPONSE', 'UPDATE_USER_ERROR');

export const updateAvatarAction = new ActionType<
    'UPDATE_AVATAR_REQUEST',
    'UPDATE_AVATAR_RESPONSE',
    'UPDATE_AVATAR_ERROR',
    { avatar_parts: IApiAvatarPart[] | null },
    IApiPopup
>('UPDATE_AVATAR_REQUEST', 'UPDATE_AVATAR_RESPONSE', 'UPDATE_AVATAR_ERROR');

export const loginAction = new ActionType<
    'LOGIN_REQUEST',
    'LOGIN_RESPONSE',
    'LOGIN_ERROR',
    { user: IApiUser },
    IApiPopup
>('LOGIN_REQUEST', 'LOGIN_RESPONSE', 'LOGIN_ERROR');

export const loadUserAction = new ActionType<
    'LOAD_USER_REQUEST',
    'LOAD_USER_RESPONSE',
    'LOAD_USER_ERROR',
    { user: IApiUser },
    IApiPopup
>('LOAD_USER_REQUEST', 'LOAD_USER_RESPONSE', 'LOAD_USER_ERROR');

export const loadGameListAction = new ActionType<
    'LOAD_GAME_LIST_REQUEST',
    'LOAD_GAME_LIST_RESPONSE',
    'LOAD_GAME_LIST_ERROR',
    IApiGamesResponse,
    IApiPopup
>('LOAD_GAME_LIST_REQUEST', 'LOAD_GAME_LIST_RESPONSE', 'LOAD_GAME_LIST_ERROR');

export const loadQuizzesAction = new ActionType<
    'LOAD_QUIZZES_REQUEST',
    'LOAD_QUIZZES_RESPONSE',
    'LOAD_QUIZZES_ERROR',
    { quizzes: IApiQuiz[] },
    IApiPopup
>('LOAD_QUIZZES_REQUEST', 'LOAD_QUIZZES_RESPONSE', 'LOAD_QUIZZES_ERROR');

export const loadFriendsAction = new ActionType<
    'LOAD_FRIENDS_REQUEST',
    'LOAD_FRIENDS_RESPONSE',
    'LOAD_FRIENDS_ERROR',
    { friends: IApiUser[] },
    IApiPopup
>('LOAD_FRIENDS_REQUEST', 'LOAD_FRIENDS_RESPONSE', 'LOAD_FRIENDS_ERROR');

/** The profile of another user, friend or not. */
export const loadUserProfileAction = new ActionType<
    'LOAD_USER_PROFILE_REQUEST',
    'LOAD_USER_PROFILE_RESPONSE',
    'LOAD_USER_PROFILE_ERROR',
    { user: IApiUser | null },
    IApiPopup,
    { id: string }
>('LOAD_USER_PROFILE_REQUEST', 'LOAD_USER_PROFILE_RESPONSE', 'LOAD_USER_PROFILE_ERROR');

/** Chat history with one opponent; `id` is the opponent's user id. */
export const loadChatAction = new ActionType<
    'LOAD_CHAT_REQUEST',
    'LOAD_CHAT_RESPONSE',
    'LOAD_CHAT_ERROR',
    IApiSendMessageResponse,
    IApiPopup,
    { id: string }
>('LOAD_CHAT_REQUEST', 'LOAD_CHAT_RESPONSE', 'LOAD_CHAT_ERROR');

export const loadTeamAction = new ActionType<
    'LOAD_TEAM_REQUEST',
    'LOAD_TEAM_RESPONSE',
    'LOAD_TEAM_ERROR',
    IApiTeamResponse,
    IApiPopup
>('LOAD_TEAM_REQUEST', 'LOAD_TEAM_RESPONSE', 'LOAD_TEAM_ERROR');

/** A change of the own team; `id` says which. The response has the team afterwards. */
export const changeTeamAction = new ActionType<
    'CHANGE_TEAM_REQUEST',
    'CHANGE_TEAM_RESPONSE',
    'CHANGE_TEAM_ERROR',
    IApiTeamResponse,
    IApiPopup,
    { id: string }
>('CHANGE_TEAM_REQUEST', 'CHANGE_TEAM_RESPONSE', 'CHANGE_TEAM_ERROR');

/** `id` is the text that is searched, or empty for suggestions. */
export const searchTeamsAction = new ActionType<
    'SEARCH_TEAMS_REQUEST',
    'SEARCH_TEAMS_RESPONSE',
    'SEARCH_TEAMS_ERROR',
    IApiTeamSearchResponse,
    IApiPopup,
    { id: string }
>('SEARCH_TEAMS_REQUEST', 'SEARCH_TEAMS_RESPONSE', 'SEARCH_TEAMS_ERROR');

/** The user's request to join a team. */
export const loadTeamRequestAction = new ActionType<
    'LOAD_TEAM_REQUEST_REQUEST',
    'LOAD_TEAM_REQUEST_RESPONSE',
    'LOAD_TEAM_REQUEST_ERROR',
    IApiTeamRequestResponse,
    IApiPopup
>('LOAD_TEAM_REQUEST_REQUEST', 'LOAD_TEAM_REQUEST_RESPONSE', 'LOAD_TEAM_REQUEST_ERROR');

/** Make or withdraw the request to join a team; `id` says which. */
export const changeTeamRequestAction = new ActionType<
    'CHANGE_TEAM_REQUEST_REQUEST',
    'CHANGE_TEAM_REQUEST_RESPONSE',
    'CHANGE_TEAM_REQUEST_ERROR',
    IApiTeamRequestResponse,
    IApiPopup,
    { id: string }
>('CHANGE_TEAM_REQUEST_REQUEST', 'CHANGE_TEAM_REQUEST_RESPONSE', 'CHANGE_TEAM_REQUEST_ERROR');

export const loadTeamInvitesAction = new ActionType<
    'LOAD_TEAM_INVITES_REQUEST',
    'LOAD_TEAM_INVITES_RESPONSE',
    'LOAD_TEAM_INVITES_ERROR',
    IApiTeamInvitesResponse,
    IApiPopup
>('LOAD_TEAM_INVITES_REQUEST', 'LOAD_TEAM_INVITES_RESPONSE', 'LOAD_TEAM_INVITES_ERROR');

/** Join a team one is invited to; `id` is the id of the team. */
export const acceptTeamInviteAction = new ActionType<
    'ACCEPT_TEAM_INVITE_REQUEST',
    'ACCEPT_TEAM_INVITE_RESPONSE',
    'ACCEPT_TEAM_INVITE_ERROR',
    IApiTeamResponse,
    IApiPopup,
    { id: string }
>('ACCEPT_TEAM_INVITE_REQUEST', 'ACCEPT_TEAM_INVITE_RESPONSE', 'ACCEPT_TEAM_INVITE_ERROR');

/** `id` is the id of the team. */
export const declineTeamInviteAction = new ActionType<
    'DECLINE_TEAM_INVITE_REQUEST',
    'DECLINE_TEAM_INVITE_RESPONSE',
    'DECLINE_TEAM_INVITE_ERROR',
    IApiBooleanResult,
    IApiPopup,
    { id: string }
>('DECLINE_TEAM_INVITE_REQUEST', 'DECLINE_TEAM_INVITE_RESPONSE', 'DECLINE_TEAM_INVITE_ERROR');

/** Invite a user to the own team; `id` is their user id. */
export const inviteToTeamAction = new ActionType<
    'INVITE_TO_TEAM_REQUEST',
    'INVITE_TO_TEAM_RESPONSE',
    'INVITE_TO_TEAM_ERROR',
    IApiBooleanResult,
    IApiPopup,
    { id: string }
>('INVITE_TO_TEAM_REQUEST', 'INVITE_TO_TEAM_RESPONSE', 'INVITE_TO_TEAM_ERROR');

/** Withdraw the invites of a user to the own team by some members; `id` is the user's id. */
export const withdrawTeamInviteAction = new ActionType<
    'WITHDRAW_TEAM_INVITE_REQUEST',
    'WITHDRAW_TEAM_INVITE_RESPONSE',
    'WITHDRAW_TEAM_INVITE_ERROR',
    IApiBooleanResult,
    IApiPopup,
    { id: string; teamId: string; inviterIds: string[] }
>('WITHDRAW_TEAM_INVITE_REQUEST', 'WITHDRAW_TEAM_INVITE_RESPONSE', 'WITHDRAW_TEAM_INVITE_ERROR');

/** The team chat; `id` is the id of its chat thread. */
export const loadTeamChatAction = new ActionType<
    'LOAD_TEAM_CHAT_REQUEST',
    'LOAD_TEAM_CHAT_RESPONSE',
    'LOAD_TEAM_CHAT_ERROR',
    IApiTeamChatResponse,
    IApiPopup,
    { id: string }
>('LOAD_TEAM_CHAT_REQUEST', 'LOAD_TEAM_CHAT_RESPONSE', 'LOAD_TEAM_CHAT_ERROR');

/** A message to the team chat; `id` is the id of its chat thread. */
export const sendTeamMessageAction = new ActionType<
    'SEND_TEAM_MESSAGE_REQUEST',
    'SEND_TEAM_MESSAGE_RESPONSE',
    'SEND_TEAM_MESSAGE_ERROR',
    IApiTeamChatResponse,
    IApiPopup,
    { id: string }
>('SEND_TEAM_MESSAGE_REQUEST', 'SEND_TEAM_MESSAGE_RESPONSE', 'SEND_TEAM_MESSAGE_ERROR');

export const createGameAction = new ActionType<
    'CREATE_GAME_REQUEST',
    'CREATE_GAME_RESPONSE',
    'CREATE_GAME_ERROR',
    IApiGameResponse,
    IApiPopup,
    { id: string }
>('CREATE_GAME_REQUEST', 'CREATE_GAME_RESPONSE', 'CREATE_GAME_ERROR');

export const declineGameAction = new ActionType<
    'DECLINE_GAME_REQUEST',
    'DECLINE_GAME_RESPONSE',
    'DECLINE_GAME_ERROR',
    IApiBooleanResult,
    IApiPopup,
    { id: number }
>('DECLINE_GAME_REQUEST', 'DECLINE_GAME_RESPONSE', 'DECLINE_GAME_ERROR');

export const giveUpGameAction = new ActionType<
    'GIVE_UP_GAME_REQUEST',
    'GIVE_UP_GAME_RESPONSE',
    'GIVE_UP_GAME_ERROR',
    IApiGameResponse,
    IApiPopup,
    { id: number }
>('GIVE_UP_GAME_REQUEST', 'GIVE_UP_GAME_RESPONSE', 'GIVE_UP_GAME_ERROR');

/** A chat message to a user; `id` is their user id. */
export const sendMessageAction = new ActionType<
    'SEND_MESSAGE_REQUEST',
    'SEND_MESSAGE_RESPONSE',
    'SEND_MESSAGE_ERROR',
    IApiSendMessageResponse,
    IApiPopup,
    { id: string; message: string }
>('SEND_MESSAGE_REQUEST', 'SEND_MESSAGE_RESPONSE', 'SEND_MESSAGE_ERROR');

export const uploadRoundAction = new ActionType<
    'UPLOAD_ROUND_REQUEST',
    'UPLOAD_ROUND_RESPONSE',
    'UPLOAD_ROUND_ERROR',
    IApiGameResponse,
    IApiPopup,
    { id: number }
>('UPLOAD_ROUND_REQUEST', 'UPLOAD_ROUND_RESPONSE', 'UPLOAD_ROUND_ERROR');

export const playBotTurnAction = new ActionType<
    'PLAY_BOT_TURN_REQUEST',
    'PLAY_BOT_TURN_RESPONSE',
    'PLAY_BOT_TURN_ERROR',
    IApiGamesResponse,
    IApiPopup,
    { id: number }
>('PLAY_BOT_TURN_REQUEST', 'PLAY_BOT_TURN_RESPONSE', 'PLAY_BOT_TURN_ERROR');

/** `id` is the id of the bot event. */
export const inviteFromBotAction = new ActionType<
    'INVITE_FROM_BOT_REQUEST',
    'INVITE_FROM_BOT_RESPONSE',
    'INVITE_FROM_BOT_ERROR',
    IApiBooleanResult,
    IApiPopup,
    { id: number }
>('INVITE_FROM_BOT_REQUEST', 'INVITE_FROM_BOT_RESPONSE', 'INVITE_FROM_BOT_ERROR');

export const loadGamesAction = new ActionType<
    'LOAD_GAMES_REQUEST',
    'LOAD_GAMES_RESPONSE',
    'LOAD_GAMES_ERROR',
    IApiGamesResponse,
    IApiPopup,
    { id: number }
>('LOAD_GAMES_REQUEST', 'LOAD_GAMES_RESPONSE', 'LOAD_GAMES_ERROR');

export const loadQuizAction = new ActionType<
    'LOAD_QUIZ_REQUEST',
    'LOAD_QUIZ_RESPONSE',
    'LOAD_QUIZ_ERROR',
    IApiQuizResponse,
    IApiPopup,
    { id: string }
>('LOAD_QUIZ_REQUEST', 'LOAD_QUIZ_RESPONSE', 'LOAD_QUIZ_ERROR');

export const uploadQuizRoundAction = new ActionType<
    'UPLOAD_QUIZ_ROUND_REQUEST',
    'UPLOAD_QUIZ_ROUND_RESPONSE',
    'UPLOAD_QUIZ_ROUND_ERROR',
    IApiQuizResponse,
    IApiPopup,
    { id: string }
>('UPLOAD_QUIZ_ROUND_REQUEST', 'UPLOAD_QUIZ_ROUND_RESPONSE', 'UPLOAD_QUIZ_ROUND_ERROR');

export const findUserAction = new ActionType<
    'FIND_USER_REQUEST',
    'FIND_USER_RESPONSE',
    'FIND_USER_ERROR',
    IApiUserSearchResponse,
    IApiPopup,
    { id: string }
>('FIND_USER_REQUEST', 'FIND_USER_RESPONSE', 'FIND_USER_ERROR');

export const addFriendAction = new ActionType<
    'ADD_FRIEND_REQUEST',
    'ADD_FRIEND_RESPONSE',
    'ADD_FRIEND_ERROR',
    { added_id: string },
    IApiPopup,
    { id: string; name: string }
>('ADD_FRIEND_REQUEST', 'ADD_FRIEND_RESPONSE', 'ADD_FRIEND_ERROR');

export const removeFriendAction = new ActionType<
    'REMOVE_FRIEND_REQUEST',
    'REMOVE_FRIEND_RESPONSE',
    'REMOVE_FRIEND_ERROR',
    { removed_id: string },
    IApiPopup,
    { id: string }
>('REMOVE_FRIEND_REQUEST', 'REMOVE_FRIEND_RESPONSE', 'REMOVE_FRIEND_ERROR');

export const loadStatsAction = new ActionType<
    'LOAD_STATS_REQUEST',
    'LOAD_STATS_RESPONSE',
    'LOAD_STATS_ERROR',
    IApiStats,
    IApiPopup
>('LOAD_STATS_REQUEST', 'LOAD_STATS_RESPONSE', 'LOAD_STATS_ERROR');

export const loadGameStatsAction = new ActionType<
    'LOAD_GAME_STATS_REQUEST',
    'LOAD_GAME_STATS_RESPONSE',
    'LOAD_GAME_STATS_ERROR',
    IApiGameStats,
    IApiPopup
>('LOAD_GAME_STATS_REQUEST', 'LOAD_GAME_STATS_RESPONSE', 'LOAD_GAME_STATS_ERROR');
