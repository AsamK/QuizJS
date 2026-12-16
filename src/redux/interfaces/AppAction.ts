import type { QuestionType } from '../../api/IApiGame';
import type {
    acceptTeamInviteAction,
    addFriendAction,
    changeTeamAction,
    changeTeamRequestAction,
    createGameAction,
    createUserAction,
    declineGameAction,
    declineTeamInviteAction,
    findUserAction,
    giveUpGameAction,
    INITIAL_MESSAGES,
    inviteFromBotAction,
    inviteToTeamAction,
    loadChatAction,
    loadFriendsAction,
    loadGameListAction,
    loadGamesAction,
    loadGameStatsAction,
    loadQuizAction,
    loadQuizzesAction,
    loadStatsAction,
    loadTeamAction,
    loadTeamChatAction,
    loadTeamInvitesAction,
    loadTeamRequestAction,
    loadUserAction,
    loadUserProfileAction,
    loginAction,
    playBotTurnAction,
    removeFriendAction,
    searchTeamsAction,
    sendMessageAction,
    sendTeamMessageAction,
    updateAvatarAction,
    updateUserAction,
    uploadQuizRoundAction,
    uploadRoundAction,
    withdrawTeamInviteAction,
} from '../actions/entities.actions';
import type {
    COOKIE_LOADED,
    FINISH_ROUND,
    FINISH_ROUND_QUIZ,
    INITIAL_GAME_STATE,
    INITIAL_QUIZ_STATE,
    NEXT_QUESTION,
    NEXT_QUESTION_QUIZ,
    SELECT_ANSWER,
    SELECT_ANSWER_QUIZ,
    SELECT_CATEGORY,
    SELECT_FRIEND,
    SELECT_GAME,
    SELECT_QUIZ,
    SHOW_CREATE_NEW_GAME,
    SET_SHOW_ALL_QUIZZES,
    SHOW_AVATAR_EDITOR,
    SHOW_PROFILE,
    SHOW_TEAM,
    SHOW_TEAM_EDITOR,
    SHOW_TEAM_SEARCH,
    START_PLAYING,
    START_PLAYING_QUIZ,
} from '../actions/ui.actions';

import type { IGameState, IQuizState } from './IAppStore';
import type { IMessage } from './IMessage';
import type { IUser } from './IUser';

type AppUiAction =
    | { type: typeof COOKIE_LOADED; cookie: string }
    | { type: typeof SHOW_CREATE_NEW_GAME; show: boolean }
    | { type: typeof SHOW_PROFILE; show: boolean }
    | { type: typeof SELECT_FRIEND; friend: IUser | null }
    | { type: typeof SHOW_TEAM; show: boolean }
    | { type: typeof SHOW_TEAM_EDITOR; show: boolean }
    | { type: typeof SHOW_TEAM_SEARCH; show: boolean }
    | { type: typeof SHOW_AVATAR_EDITOR; show: boolean }
    | { type: typeof SET_SHOW_ALL_QUIZZES; showAll: boolean }
    | { type: typeof SELECT_GAME; gameId: number | null }
    | { type: typeof START_PLAYING; gameId: number; timestamp: number }
    | { type: typeof SELECT_CATEGORY; gameId: number; categoryId: number; timestamp: number }
    | {
          type: typeof SELECT_ANSWER;
          gameId: number;
          answerIndex: number;
          questionType: QuestionType;
          timestamp: number;
      }
    | { type: typeof NEXT_QUESTION; gameId: number; timestamp: number }
    | { type: typeof FINISH_ROUND; gameId: number }
    | { type: typeof SELECT_QUIZ; quizId: string | null }
    | { type: typeof START_PLAYING_QUIZ; quizId: string; timestamp: number }
    | { type: typeof SELECT_ANSWER_QUIZ; quizId: string; answerIndex: number; timestamp: number }
    | { type: typeof NEXT_QUESTION_QUIZ; quizId: string; timestamp: number }
    | { type: typeof FINISH_ROUND_QUIZ; quizId: string };

type AppBackendAction =
    | { type: typeof INITIAL_MESSAGES; messages: IMessage[] }
    | typeof createUserAction.ALL_ACTIONS_ONLY_TYPE
    | typeof updateUserAction.ALL_ACTIONS_ONLY_TYPE
    | typeof updateAvatarAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loginAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadUserAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadGameListAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadQuizzesAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadFriendsAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadUserProfileAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadChatAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadTeamAction.ALL_ACTIONS_ONLY_TYPE
    | typeof changeTeamAction.ALL_ACTIONS_ONLY_TYPE
    | typeof searchTeamsAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadTeamRequestAction.ALL_ACTIONS_ONLY_TYPE
    | typeof changeTeamRequestAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadTeamInvitesAction.ALL_ACTIONS_ONLY_TYPE
    | typeof acceptTeamInviteAction.ALL_ACTIONS_ONLY_TYPE
    | typeof declineTeamInviteAction.ALL_ACTIONS_ONLY_TYPE
    | typeof inviteToTeamAction.ALL_ACTIONS_ONLY_TYPE
    | typeof withdrawTeamInviteAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadTeamChatAction.ALL_ACTIONS_ONLY_TYPE
    | typeof sendTeamMessageAction.ALL_ACTIONS_ONLY_TYPE
    | typeof createGameAction.ALL_ACTIONS_ONLY_TYPE
    | typeof declineGameAction.ALL_ACTIONS_ONLY_TYPE
    | typeof giveUpGameAction.ALL_ACTIONS_ONLY_TYPE
    | typeof inviteFromBotAction.ALL_ACTIONS_ONLY_TYPE
    | typeof playBotTurnAction.ALL_ACTIONS_ONLY_TYPE
    | typeof uploadRoundAction.ALL_ACTIONS_ONLY_TYPE
    | typeof sendMessageAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadGamesAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadQuizAction.ALL_ACTIONS_ONLY_TYPE
    | typeof uploadQuizRoundAction.ALL_ACTIONS_ONLY_TYPE
    | typeof findUserAction.ALL_ACTIONS_ONLY_TYPE
    | typeof addFriendAction.ALL_ACTIONS_ONLY_TYPE
    | typeof removeFriendAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadStatsAction.ALL_ACTIONS_ONLY_TYPE
    | typeof loadGameStatsAction.ALL_ACTIONS_ONLY_TYPE;

export type AppAction =
    | { type: typeof INITIAL_GAME_STATE; gameStates: [[number, IGameState]] }
    | { type: typeof INITIAL_QUIZ_STATE; quizStates: [[string, IQuizState]] }
    | AppBackendAction
    | AppUiAction;
