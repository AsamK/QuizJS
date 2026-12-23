import type { ThunkAction, ThunkDispatch } from 'redux-thunk';

import {
    apiAcceptTeamInvite,
    apiAddFriend,
    apiAnswerTeamRequest,
    apiCancelTeamRequest,
    apiContributeToTeamBoost,
    apiCreateGame,
    apiCreateRandomGame,
    apiCreateTeam,
    apiCreateUser,
    apiDeclineGame,
    apiDeclineTeamInvite,
    apiFindUser,
    apiForgotPassword,
    apiGiveUpGame,
    apiHandOverTeam,
    apiInviteFromBot,
    apiInviteToTeam,
    apiJoinTeam,
    apiLeaveTeam,
    apiLogin,
    apiPlayBotTurn,
    apiRemoveFriend,
    apiRemoveTeamMember,
    apiRequestChatMessages,
    apiRequestCurrentGame,
    apiRequestDueBotEvents,
    apiRequestFriends,
    apiRequestGameList,
    apiRequestGames,
    apiRequestGameStats,
    apiRequestQuiz,
    apiRequestQuizzes,
    apiRequestStats,
    apiRequestTeam,
    apiRequestTeamChat,
    apiRequestTeamInvites,
    apiRequestTeamRequest,
    apiRequestToJoinTeam,
    apiRequestUser,
    apiRequestUserProfile,
    apiRequestUploadQuizRound,
    apiRequestUploadRound,
    apiSearchTeams,
    apiSendMessage,
    apiSendTeamMessage,
    apiSetTeamModerator,
    apiSubmitsEveryRound,
    apiUpdateAvatarParts,
    apiUpdateTeam,
    apiUpdateUser,
    apiWithdrawTeamInvite,
} from '../api/api';
import type { IApiUserUpdate, RandomOpponent } from '../api/api';
import { QuestionType } from '../api/IApiGame';
import type {
    IApiTeam,
    IApiTeamInvite,
    IApiTeamRequest,
    IApiTeamResponse,
    IApiTeamSettings,
    IApiTeamSummary,
} from '../api/IApiTeam';
import type { IApiAvatarPart } from '../api/IApiAvatarPart';
import type { IApiPopup } from '../api/IApiPopup';
import { QUESTIONS_PER_ROUND, STORAGE_KEY_COOKIE } from '../consts';

import {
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
} from './actions/entities.actions';
import { LoadingState } from './actions/requests.utils';
import type { ActionType } from './actions/requests.utils';
import {
    finishRound,
    finishRoundQuiz,
    nextQuestion,
    nextQuestionQuiz,
    selectAnswer,
    selectAnswerQuiz,
    selectCategory,
    setShowAllQuizzes,
    showTeam,
    showTeamEditor,
    showTeamSearch,
} from './actions/ui.actions';
import type { AppAction } from './interfaces/AppAction';
import type { IAppStore } from './interfaces/IAppStore';
import { MainView } from './MainView';
import {
    gameQuestionsSelector,
    gamesSelector,
    loadingSelector,
    quizzesSelector,
    teamSearchSelector,
    teamSelector,
} from './selectors/entities.selectors';
import {
    gameIdToGameStateSelector,
    mainViewSelector,
    quizIdToQuizStateSelector,
    selectedFriendSelector,
    selectedGameIdSelector,
    selectedGameQuestionSelector,
    selectedGameQuestionsSelector,
    selectedGameSelector,
    selectedGameStateSelector,
    selectedQuizIdSelector,
    selectedQuizQuestionsSelector,
    selectedQuizYourAnswersIncludingPendingSelector,
    showAnswerSelector,
    shownChatUserIdSelector,
} from './selectors/ui.selectors';
import {
    finishedQuizAnswersLength,
    getGameStateOrDefault,
    getQuizStateOrDefault,
    isGameOutdated,
    isGameRunning,
    isTurnOver,
} from './utils';

export type AppThunkAction<R = void> = ThunkAction<R, IAppStore, undefined, AppAction>;
export type AppThunkDispatch = ThunkDispatch<IAppStore, undefined, AppAction>;

function showPopup(popup: IApiPopup): void {
    // TODO Show some overlay instead of a modal alert
    alert(popup.popup_title + '\n' + popup.popup_mess);
}

/**
 *
 * @param possiblePopup
 * @returns true, if popup was handled and result should be skipped, otherwise false
 */
function handlePopup(possiblePopup: IApiPopup | { popup: IApiPopup } | object): boolean {
    if (!('popup_mess' in possiblePopup)) {
        if ('popup' in possiblePopup && possiblePopup.popup != null) {
            showPopup(possiblePopup.popup);
        }
        return false;
    }
    showPopup(possiblePopup);
    return !!possiblePopup.skip;
}

function requestHandleHelper<T extends object, R>(
    dispatch: AppThunkDispatch,
    oncompleted: (data: Exclude<T, IApiPopup>) => R,
): (data: T) => R | never {
    return data => {
        if (handlePopup(data)) {
            throw new Error('Request answered with a popup');
        }
        return oncompleted(data as Exclude<T, IApiPopup>);
    };
}

function handleRequest<
    T extends object,
    REQUEST extends string,
    RESPONSE,
    ERROR,
    T5,
    REQUEST_INFO extends { id: string | number } | undefined,
>(
    dispatch: AppThunkDispatch,
    sendRequest: () => Promise<T>,
    action: ActionType<REQUEST, RESPONSE, ERROR, Exclude<T, IApiPopup>, T5, REQUEST_INFO>,
    requestInfo: REQUEST_INFO,
): Promise<T> {
    dispatch(action.createRequestAction(requestInfo) as unknown as AppAction);
    return sendRequest()
        .then(
            requestHandleHelper(dispatch, res => {
                dispatch(action.createResponseAction(res, requestInfo) as unknown as AppAction);
                return res;
            }),
        )
        .catch((e: unknown) => {
            dispatch(
                action.createErrorAction('Request failed', requestInfo) as unknown as AppAction,
            );
            throw e;
        });
}

export function login(userName: string, password: string): AppThunkAction<Promise<unknown>> {
    return dispatch =>
        handleRequest(
            dispatch,
            () =>
                apiLogin(userName, password).then(res => {
                    if (handlePopup(res)) {
                        // oxlint-disable-next-line @typescript-eslint/only-throw-error
                        throw res;
                    }
                    if ('cookie' in res) {
                        localStorage.setItem(STORAGE_KEY_COOKIE, res.cookie);
                        return res.body;
                    }
                    // oxlint-disable-next-line @typescript-eslint/only-throw-error
                    throw res;
                }),
            loginAction,
            undefined,
        );
}

/**
 * Run a background load. A failure was already dispatched as an error action
 * (and any popup shown), so it is swallowed rather than left unhandled.
 */
function load(request: Promise<unknown>): void {
    request.catch(() => {
        // Already surfaced, see above.
    });
}

/** The own account (name, email, avatar). */
export function loadUser(): AppThunkAction {
    return dispatch => {
        load(handleRequest(dispatch, () => apiRequestUser(), loadUserAction, undefined));
    };
}

/** Play the bot's turn in a game, unless that is already in progress. */
function playBotTurn(gameId: number): AppThunkAction {
    return (dispatch, getState) => {
        const loadingStates = loadingSelector(getState());
        if (playBotTurnAction.getLoadingState(loadingStates, gameId) === LoadingState.LOADING) {
            return;
        }
        // If it fails, the next time the game is loaded tries again.
        load(
            handleRequest(dispatch, () => apiPlayBotTurn(gameId), playBotTurnAction, {
                id: gameId,
            }),
        );
    };
}

/**
 * Load the current state of all outdated games, see {@link isGameOutdated}. Run this
 * after games were loaded.
 */
function loadOutdatedGames(): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const gameStates = gameIdToGameStateSelector(state);
        for (const game of gamesSelector(state)) {
            const gameId = game.game_id;
            if (isGameOutdated(game, getGameStateOrDefault(gameStates, gameId))) {
                load(
                    handleRequest(dispatch, () => apiRequestCurrentGame(gameId), loadGamesAction, {
                        id: gameId,
                    }).then(() => dispatch(playBotTurns())),
                );
            }
        }
    };
}

/** Play the turns of all bots that are up. Run this after games were updated. */
function playBotTurns(): AppThunkAction {
    return (dispatch, getState) => {
        for (const game of gamesSelector(getState())) {
            if (game.bot_turn) {
                dispatch(playBotTurn(game.game_id));
            }
        }
    };
}

/**
 * Have the bots of running events invite the user. Run this after the game list
 * was loaded: an event is done once the list has a game with its bot. A declined
 * invite is not in the list, so each event is also tried only once per page load.
 */
function inviteFromEventBots(): AppThunkAction<Promise<void>> {
    return async (dispatch, getState) => {
        const events = await apiRequestDueBotEvents();
        const newEvents = events.filter(event => {
            const state = getState();
            return (
                inviteFromBotAction.getLoadingState(loadingSelector(state), event.eventId) ===
                    LoadingState.INITIAL &&
                !gamesSelector(state).some(
                    game =>
                        game.opponent.user_id === event.botId && game.created_at >= event.startsAt,
                )
            );
        });
        if (newEvents.length === 0) {
            return;
        }
        await Promise.all(
            newEvents.map(event =>
                handleRequest(dispatch, () => apiInviteFromBot(event.botId), inviteFromBotAction, {
                    id: event.eventId,
                }),
            ),
        );
        dispatch(loadGameList());
    };
}

/** All games, without chat messages. */
export function loadGameList(): AppThunkAction {
    return dispatch => {
        load(
            handleRequest(dispatch, () => apiRequestGameList(), loadGameListAction, undefined)
                .then(() => dispatch(loadOutdatedGames()))
                .then(() => dispatch(playBotTurns()))
                .then(() => dispatch(inviteFromEventBots())),
        );
    };
}

/** The quizzes, only the active ones unless "show all" is on. */
export function loadQuizzes(): AppThunkAction {
    return (dispatch, getState) => {
        const onlyActiveQuizzes = !getState().ui.showAllQuizzes;
        load(
            handleRequest(
                dispatch,
                () => apiRequestQuizzes(onlyActiveQuizzes),
                loadQuizzesAction,
                undefined,
            ),
        );
    };
}

export function loadFriends(): AppThunkAction {
    return dispatch => {
        load(handleRequest(dispatch, () => apiRequestFriends(), loadFriendsAction, undefined));
    };
}

/**
 * Load the friends unless they are already there. Enough to tell whether a user is a
 * friend: adding and removing friends keeps the list up to date.
 */
export function loadFriendsIfNeeded(): AppThunkAction {
    return (dispatch, getState) => {
        const loadingState = loadFriendsAction.getLoadingState(loadingSelector(getState()));
        if (loadingState !== LoadingState.SUCCESS && loadingState !== LoadingState.LOADING) {
            dispatch(loadFriends());
        }
    };
}

/** The current profile of another user, friend or not. */
export function loadUserProfile(userId: string): AppThunkAction {
    return dispatch => {
        load(
            handleRequest(dispatch, () => apiRequestUserProfile(userId), loadUserProfileAction, {
                id: userId,
            }),
        );
    };
}

/** The chat history with one opponent. */
export function loadChat(opponentUserId: string): AppThunkAction {
    return dispatch => {
        load(
            handleRequest(dispatch, () => apiRequestChatMessages(opponentUserId), loadChatAction, {
                id: opponentUserId,
            }),
        );
    };
}

/** The own team, without its chat messages. */
export function loadTeam(): AppThunkAction {
    return dispatch => {
        load(handleRequest(dispatch, () => apiRequestTeam(), loadTeamAction, undefined));
    };
}

/** The received invites to teams, and those to the own team. */
export function loadTeamInvites(): AppThunkAction {
    return dispatch => {
        load(
            handleRequest(
                dispatch,
                () => apiRequestTeamInvites(),
                loadTeamInvitesAction,
                undefined,
            ),
        );
    };
}

/** Join the team of the given invites, leave the current one, and show the new one. */
export function acceptTeamInvites(invites: IApiTeamInvite[]): AppThunkAction {
    return (dispatch, getState) => {
        const teamId = invites[0].team_id;
        const currentTeamId = teamSelector(getState())?.team_id ?? null;
        handleRequest(
            dispatch,
            () =>
                apiAcceptTeamInvite(
                    teamId,
                    invites.map(i => i.inviter_id),
                    currentTeamId,
                ),
            acceptTeamInviteAction,
            { id: teamId },
        )
            .then(() => dispatch(showTeam()))
            .catch(() => {
                // The popup was shown. It means that what we have is outdated.
                dispatch(loadTeam());
                dispatch(loadTeamInvites());
            });
    };
}

/** Decline all given invites, which are to the same team. */
export function declineTeamInvites(invites: IApiTeamInvite[]): AppThunkAction {
    return dispatch => {
        const teamId = invites[0].team_id;
        handleRequest(
            dispatch,
            () =>
                apiDeclineTeamInvite(
                    teamId,
                    invites.map(i => i.inviter_id),
                ),
            declineTeamInviteAction,
            { id: teamId },
        ).catch(() => dispatch(loadTeamInvites()));
    };
}

/** Change the own team; `id` identifies the change. Resolves to whether it succeeded. */
function changeTeam(
    id: string,
    change: (team: IApiTeam) => Promise<IApiTeamResponse | IApiPopup>,
): AppThunkAction<Promise<boolean>> {
    return async (dispatch, getState) => {
        const team = teamSelector(getState());
        if (!team) {
            return false;
        }
        try {
            await handleRequest(dispatch, () => change(team), changeTeamAction, { id });
            return true;
        } catch {
            // The popup was shown. It can mean that what we have is outdated.
            dispatch(loadTeam());
            return false;
        }
    };
}

/** Find teams by name or id, or suggest some if `text` is empty. */
export function searchTeams(text: string): AppThunkAction {
    return dispatch => {
        load(handleRequest(dispatch, () => apiSearchTeams(text), searchTeamsAction, { id: text }));
    };
}

/** The team the user asked to join, if there is no answer yet. */
export function loadTeamRequest(): AppThunkAction {
    return dispatch => {
        load(
            handleRequest(
                dispatch,
                () => apiRequestTeamRequest(),
                loadTeamRequestAction,
                undefined,
            ),
        );
    };
}

/** Join an open team and show it. */
export function joinTeam({ team_id }: IApiTeamSummary): AppThunkAction {
    return async (dispatch, getState) => {
        try {
            await handleRequest(dispatch, () => apiJoinTeam(team_id), changeTeamAction, {
                id: `join-${team_id}`,
            });
        } catch {
            // The popup was shown. It can mean that what we have is outdated.
            dispatch(loadTeam());
            dispatch(searchTeams(teamSearchSelector(getState()).text));
            return;
        }
        dispatch(showTeam());
        dispatch(showTeamSearch(false));
    };
}

/** Ask to join a team. */
export function requestToJoinTeam({ team_id }: IApiTeamSummary): AppThunkAction {
    return async dispatch => {
        try {
            await handleRequest(
                dispatch,
                () => apiRequestToJoinTeam(team_id),
                changeTeamRequestAction,
                { id: team_id },
            );
        } catch {
            // The popup was shown. It can mean that what we have is outdated.
            dispatch(loadTeam());
            dispatch(loadTeamRequest());
        }
    };
}

/** Withdraw the request to join a team. */
export function cancelTeamRequest(): AppThunkAction {
    return dispatch => {
        handleRequest(dispatch, () => apiCancelTeamRequest(), changeTeamRequestAction, {
            id: 'cancel',
        }).catch(() => dispatch(loadTeamRequest()));
    };
}

/** Create a team and show it. If that fails, the editor stays open. */
export function createTeam(settings: IApiTeamSettings): AppThunkAction {
    return async dispatch => {
        try {
            await handleRequest(dispatch, () => apiCreateTeam(settings), changeTeamAction, {
                id: 'create',
            });
        } catch {
            // The popup was shown.
            return;
        }
        dispatch(showTeam());
        dispatch(showTeamEditor(false));
    };
}

/**
 * Save the settings that differ from those of the given `team`, and close the editor.
 * If saving fails, it stays open.
 */
export function updateTeam(team: IApiTeamSettings, settings: IApiTeamSettings): AppThunkAction {
    return async dispatch => {
        const { name, motto, crest, is_open } = settings;
        const changes: Partial<IApiTeamSettings> = {
            ...(name !== team.name && { name }),
            ...(motto !== team.motto && { motto }),
            ...((crest?.icon !== team.crest?.icon || crest?.color !== team.crest?.color) && {
                crest,
            }),
            ...(is_open !== team.is_open && { is_open }),
        };
        if (
            Object.keys(changes).length === 0 ||
            (await dispatch(
                changeTeam('settings', ({ team_id }) => apiUpdateTeam(team_id, changes)),
            ))
        ) {
            dispatch(showTeamEditor(false));
        }
    };
}

/** Leave the own team, and its page unless the user is in another one. */
export function leaveTeam(): AppThunkAction {
    return (dispatch, getState) => {
        void dispatch(changeTeam('leave', team => apiLeaveTeam(team.team_id))).then(() => {
            if (!teamSelector(getState())) {
                dispatch(showTeam(false));
            }
        });
    };
}

/** Make another member the captain. */
export function handOverTeam(userId: string): AppThunkAction {
    return dispatch => {
        void dispatch(
            changeTeam(`captain-${userId}`, team => apiHandOverTeam(team.team_id, userId)),
        );
    };
}

/** Make a member a moderator, or an ordinary member again. */
export function setTeamModerator(userId: string, isModerator: boolean): AppThunkAction {
    return dispatch => {
        void dispatch(
            changeTeam(`moderator-${userId}`, team =>
                apiSetTeamModerator(team.team_id, userId, isModerator),
            ),
        );
    };
}

/** Remove a member from the own team. */
export function removeTeamMember(userId: string): AppThunkAction {
    return dispatch => {
        void dispatch(changeTeam(`remove-${userId}`, team => apiRemoveTeamMember(team, userId)));
    };
}

/** Accept or deny a request to join the own team. */
export function answerTeamRequest(request: IApiTeamRequest, accept: boolean): AppThunkAction {
    return dispatch => {
        void dispatch(
            changeTeam(`request-${request.user.user_id}`, team =>
                apiAnswerTeamRequest(team, request, accept),
            ),
        );
    };
}

/** Invite a user to the own team. */
export function inviteToTeam(userId: string): AppThunkAction {
    return (dispatch, getState) => {
        const team = teamSelector(getState());
        if (!team) {
            return;
        }
        load(
            handleRequest(
                dispatch,
                () => apiInviteToTeam(team.team_id, userId),
                inviteToTeamAction,
                { id: userId },
            ).finally(() => dispatch(loadTeamInvites())),
        );
    };
}

/** Withdraw the invites of a user to the own team that the given members sent. */
export function withdrawTeamInvite(userId: string, inviterIds: string[]): AppThunkAction {
    return (dispatch, getState) => {
        const team = teamSelector(getState());
        if (!team) {
            return;
        }
        load(
            handleRequest(
                dispatch,
                () => apiWithdrawTeamInvite(team.team_id, inviterIds, userId),
                withdrawTeamInviteAction,
                { id: userId, teamId: team.team_id, inviterIds },
            ).finally(() => {
                // Also succeeds if the user has accepted the invite meanwhile. And a load
                // started before can still bring the invite back.
                dispatch(loadTeam());
                dispatch(loadTeamInvites());
            }),
        );
    };
}

/** Data of the team screen: the invites, the team and then its chat, which may be a new one. */
export function loadTeamScreen(): AppThunkAction {
    return (dispatch, getState) => {
        dispatch(loadTeamInvites());
        load(
            handleRequest(dispatch, () => apiRequestTeam(), loadTeamAction, undefined).then(() => {
                const team = teamSelector(getState());
                const chatThreadId = team?.chat_thread_id;
                return team && chatThreadId
                    ? handleRequest(
                          dispatch,
                          () => apiRequestTeamChat(team.team_id, chatThreadId),
                          loadTeamChatAction,
                          { id: chatThreadId },
                      )
                    : undefined;
            }),
        );
    };
}

/** Switch between only active and all (incl. past) quizzes and reload them. */
export function changeShowAllQuizzes(showAll: boolean): AppThunkAction {
    return dispatch => {
        dispatch(setShowAllQuizzes(showAll));
        dispatch(loadQuizzes());
    };
}

export function loadGame(gameId: number): AppThunkAction {
    return dispatch => {
        load(
            handleRequest(dispatch, () => apiRequestGames([gameId]), loadGamesAction, {
                id: gameId,
            })
                .then(() => dispatch(loadOutdatedGames()))
                .then(() => dispatch(playBotTurns())),
        );
    };
}

/** Data of the start screen: own account, team and team invites, game list and quizzes. */
export function loadStartScreen(): AppThunkAction {
    return dispatch => {
        dispatch(loadUser());
        dispatch(loadTeam());
        dispatch(loadTeamInvites());
        dispatch(loadGameList());
        dispatch(loadQuizzes());
    };
}

/** Data of the game screen: the game, the chat with its opponent and the friends
 * (for the add/remove friend button). */
export function loadGameScreen(gameId: number): AppThunkAction {
    return (dispatch, getState) => {
        dispatch(loadGame(gameId));
        const opponentId = gamesSelector(getState()).find(g => g.game_id === gameId)?.opponent
            .user_id;
        if (opponentId) {
            dispatch(loadChat(opponentId));
        }
        dispatch(loadFriendsIfNeeded());
    };
}

/**
 * Reload what a push can be about: the games and the chat on screen, if any. A push
 * doesn't say reliably which of them changed.
 */
export function refreshAfterPush(): AppThunkAction {
    return (dispatch, getState) => {
        // Also updates the game that is open.
        dispatch(loadGameList());
        const chatUserId = shownChatUserIdSelector(getState());
        if (chatUserId) {
            dispatch(loadChat(chatUserId));
        }
        const mainView = mainViewSelector(getState());
        if (mainView === MainView.TEAM) {
            dispatch(loadTeamScreen());
        } else if (mainView === MainView.START) {
            dispatch(loadTeamInvites());
        }
    };
}

/** Data of the profile screen; the statistics load their own. */
export function loadProfileScreen(): AppThunkAction {
    return dispatch => {
        dispatch(loadUser());
        dispatch(loadTeam());
        dispatch(loadTeamRequest());
        dispatch(loadFriends());
    };
}

/** Data of a friend's page, without the chat, which loads its own. */
export function loadFriendScreen(): AppThunkAction {
    return (dispatch, getState) => {
        const userId = selectedFriendSelector(getState())?.user_id;
        if (userId) {
            dispatch(loadUserProfile(userId));
        }
        // For the add/remove friend button.
        dispatch(loadFriendsIfNeeded());
        dispatch(loadFriendStats());
        dispatch(loadTeamInvites());
    };
}

/** Reload the data shown on the current screen. */
export function refreshCurrentView(): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        switch (mainViewSelector(state)) {
            case MainView.START:
                dispatch(loadStartScreen());
                break;
            case MainView.GAME: {
                const gameId = selectedGameIdSelector(state);
                if (gameId != null) {
                    dispatch(loadGameScreen(gameId));
                }
                break;
            }
            case MainView.QUIZ: {
                const quizId = selectedQuizIdSelector(state);
                if (quizId != null) {
                    dispatch(loadQuiz(quizId));
                }
                break;
            }
            case MainView.CREATE_GAME:
                dispatch(loadFriends());
                break;
            case MainView.PROFILE:
                dispatch(loadProfileScreen());
                dispatch(loadUserStats());
                dispatch(loadFriendStats());
                break;
            case MainView.FRIEND: {
                dispatch(loadFriendScreen());
                const chatUserId = shownChatUserIdSelector(state);
                if (chatUserId) {
                    dispatch(loadChat(chatUserId));
                }
                break;
            }
            case MainView.TEAM:
                dispatch(loadTeamScreen());
                break;
            case MainView.TEAM_SEARCH:
                dispatch(loadTeam());
                dispatch(loadTeamRequest());
                dispatch(searchTeams(teamSearchSelector(state).text));
                break;
            case MainView.TEAM_EDITOR:
                dispatch(loadTeam());
                break;
            case MainView.AVATAR_EDITOR:
                dispatch(loadUser());
                break;
            case MainView.SELECT_CATEGORY:
            case MainView.GAME_INTERROGATION:
            case MainView.QUIZ_INTERROGATION:
                // Mid-round: nothing to reload.
                break;
        }
    };
}

export function loadQuiz(quizId: string): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiRequestQuiz(quizId), loadQuizAction, {
            id: quizId,
        });
    };
}

export function createUser(name: string, email: string, password: string): AppThunkAction {
    return dispatch => {
        void handleRequest(
            dispatch,
            () =>
                apiCreateUser(name, email, password).then(res => {
                    // Registration errors come back as a popup (e.g. "email already
                    // registered"); show it rather than letting the object bubble
                    // up as an uncaught runtime error.
                    if (handlePopup(res)) {
                        // oxlint-disable-next-line @typescript-eslint/only-throw-error
                        throw res;
                    }
                    if ('cookie' in res) {
                        localStorage.setItem(STORAGE_KEY_COOKIE, res.cookie);
                        return res.body;
                    }
                    // oxlint-disable-next-line @typescript-eslint/only-throw-error
                    throw res;
                }),
            createUserAction,
            undefined,
        ).catch(() => {
            // The failure was already surfaced (popup) and dispatched as an error
            // action; swallow it so it does not bubble as an unhandled rejection.
        });
    };
}

export function forgotPassword(email: string): AppThunkAction {
    return () => {
        // apiForgotPassword always resolves to a popup (success note or the
        // server's error); show it. No store state changes, so no action needed.
        void apiForgotPassword(email)
            .then(popup => handlePopup(popup))
            .catch(() =>
                showPopup({
                    popup_title: 'Fehler',
                    popup_mess: 'Fehler bei der Verbindung zum Server.',
                }),
            );
    };
}

/** Change the given fields of the own account; the others stay as they are. */
export function updateUser(fields: IApiUserUpdate): AppThunkAction {
    return dispatch => {
        void handleRequest(
            dispatch,
            () =>
                apiUpdateUser(fields).then(({ cookie, body }) => {
                    localStorage.setItem(STORAGE_KEY_COOKIE, cookie);
                    return body;
                }),
            updateUserAction,
            undefined,
        );
    };
}

/** Save the own composed avatar; resolves once it is stored. */
export function updateAvatar(parts: IApiAvatarPart[]): AppThunkAction<Promise<unknown>> {
    return dispatch =>
        handleRequest(dispatch, () => apiUpdateAvatarParts(parts), updateAvatarAction, undefined);
}

export function addFriend(userId: string, name = ''): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiAddFriend(userId), addFriendAction, {
            id: userId,
            name,
            // The new entry only has the name.
        }).then(() => dispatch(loadUserProfile(userId)));
    };
}

export function removeFriend(userId: string): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiRemoveFriend(userId), removeFriendAction, {
            id: userId,
        });
    };
}

/** Let a started game count for the team. Runs in the background: the game matters more. */
function contributeToTeamBoost(): void {
    apiContributeToTeamBoost().catch((error: unknown) => {
        console.warn('Could not contribute to the team boost', error);
    });
}

export function createRandomGame(opponent: RandomOpponent = 'human'): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiCreateRandomGame(opponent), createGameAction, {
            id: opponent,
        })
            .then(() => {
                contributeToTeamBoost();
                dispatch(playBotTurns());
            })
            .catch(() => {
                // A "no opponent found" popup was already shown and dispatched as an
                // error action; swallow it so it does not bubble as an unhandled rejection.
            });
    };
}

export function createGame(userId: string): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiCreateGame(userId), createGameAction, {
            id: userId,
        }).then(() => {
            contributeToTeamBoost();
            dispatch(playBotTurns());
        });
    };
}

export function declineGame(gameId: number): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiDeclineGame(gameId), declineGameAction, {
            id: gameId,
        });
    };
}

export function giveUpGame(gameId: number): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiGiveUpGame(gameId), giveUpGameAction, {
            id: gameId,
        });
    };
}

/** Send a chat message to a user. */
export function sendMessage(userId: string, message: string): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiSendMessage(userId, message), sendMessageAction, {
            id: userId,
            message,
        });
    };
}

/** Post to the chat of the own team. */
export function sendTeamMessage(message: string): AppThunkAction {
    return (dispatch, getState) => {
        const team = teamSelector(getState());
        const chatThreadId = team?.chat_thread_id;
        if (!team || !chatThreadId) {
            return;
        }
        void handleRequest(
            dispatch,
            () => apiSendTeamMessage(team.team_id, chatThreadId, message),
            sendTeamMessageAction,
            { id: chatThreadId },
        );
    };
}

/**
 * Upload the pending answers of a game. Only one upload per game runs at a time,
 * but playing goes on meanwhile: if our turn was finished during the upload, the
 * remaining answers are uploaded afterwards.
 */
function uploadRound(gameId: number): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const game = gamesSelector(state).find(g => g.game_id === gameId);
        if (
            game == null ||
            uploadRoundAction.getLoadingState(loadingSelector(state), gameId) ===
                LoadingState.LOADING
        ) {
            return;
        }

        const gameState = getGameStateOrDefault(gameIdToGameStateSelector(state), gameId);

        const pendingAnswers =
            gameState.pendingSelectedAnswer === null
                ? gameState.pendingAnswers
                : [...gameState.pendingAnswers, gameState.pendingSelectedAnswer];

        const pendingQuestionTypes =
            gameState.pendingSelectedQuestionType === null
                ? gameState.pendingQuestionTypes
                : [...gameState.pendingQuestionTypes, gameState.pendingSelectedQuestionType];

        const answers = [...game.your_answers, ...pendingAnswers];
        void handleRequest(
            dispatch,
            () =>
                apiRequestUploadRound(gameId, 0, gameState.selectedCategoryIndex || 0, answers, [
                    ...game.your_question_types,
                    ...pendingQuestionTypes,
                ]),
            uploadRoundAction,
            { id: gameId },
        )
            .then(() => dispatch(playBotTurns()))
            .catch((error: unknown) => {
                // The answers stay pending, see nextQuestionSelectedGame.
                console.warn('Could not upload the answers', error);
            })
            .finally(() => dispatch(uploadRoundFinishedSince(gameId, answers.length)));
    };
}

/** Upload a finished turn if it has more than the `uploadedLength` answers of the last upload. */
function uploadRoundFinishedSince(gameId: number, uploadedLength: number): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const game = gamesSelector(state).find(g => g.game_id === gameId);
        const questions = gameQuestionsSelector(state).get(gameId);
        if (game == null || questions == null) {
            return;
        }
        const { pendingAnswers } = getGameStateOrDefault(gameIdToGameStateSelector(state), gameId);
        const answersLength = game.your_answers.length + pendingAnswers.length;
        if (
            isGameRunning(game) &&
            pendingAnswers.length > 0 &&
            answersLength > uploadedLength &&
            isTurnOver(game, answersLength, questions.length)
        ) {
            dispatch(uploadRound(gameId));
        }
    };
}

export function uploadRoundForSelectedGame(): AppThunkAction {
    return (dispatch, getState) => {
        const gameId = selectedGameIdSelector(getState());
        if (gameId != null) {
            dispatch(uploadRound(gameId));
        }
    };
}

export function selectCategoryForSelectedGame(categoryId: number): AppThunkAction {
    return (dispatch, getState) => {
        const gameId = selectedGameIdSelector(getState());
        if (gameId == null) {
            return;
        }
        dispatch(selectCategory(gameId, categoryId, Date.now()));
    };
}

export function selectAnswerForSelectedGame(answerIndex: number): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const gameId = selectedGameIdSelector(state);
        const gameState = selectedGameStateSelector(state);
        if (gameState.pendingSelectedAnswer != null || gameId == null) {
            return;
        }

        const question = selectedGameQuestionSelector(state);
        const questionType =
            !question || !question.image_url ? QuestionType.NORMAL : QuestionType.IMAGE;
        dispatch(selectAnswer(gameId, answerIndex, questionType, Date.now()));
    };
}

export function nextQuestionSelectedGame(): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const gameId = selectedGameIdSelector(state);
        const game = selectedGameSelector(state);
        const questions = selectedGameQuestionsSelector(state);
        const gameState = selectedGameStateSelector(state);
        if (
            gameState.pendingSelectedAnswer == null ||
            gameId == null ||
            game == null ||
            questions == null
        ) {
            return;
        }

        const pendingAnswersLength = gameState.pendingAnswers.length + 1;

        if (pendingAnswersLength % QUESTIONS_PER_ROUND === 0) {
            const answersLength = game.your_answers.length + pendingAnswersLength;
            // Answers that are not uploaded now, or whose upload fails, stay pending
            // and are uploaded together with the next round.
            if (isTurnOver(game, answersLength, questions.length) || apiSubmitsEveryRound()) {
                dispatch(uploadRoundForSelectedGame());
            }
            dispatch(finishRound(gameId));
        } else {
            dispatch(nextQuestion(gameId, Date.now()));
        }
    };
}

/**
 * Upload the finished rounds of a quiz if they have more than `uploadedLength`
 * answers. Only one upload per quiz runs at a time; rounds finished meanwhile are
 * uploaded afterwards.
 */
function uploadQuizRounds(quizId: string, uploadedLength = 0): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const quiz = quizzesSelector(state).find(q => q.quiz_id === quizId);
        if (
            quiz == null ||
            uploadQuizRoundAction.getLoadingState(loadingSelector(state), quizId) ===
                LoadingState.LOADING
        ) {
            return;
        }

        const { pendingAnswers } = getQuizStateOrDefault(quizIdToQuizStateSelector(state), quizId);
        const allAnswers = [...quiz.your_answers.answers, ...pendingAnswers];
        const answers = allAnswers.slice(
            0,
            finishedQuizAnswersLength(allAnswers.length, quiz.questions.length),
        );
        if (answers.length <= Math.max(quiz.your_answers.answers.length, uploadedLength)) {
            return;
        }
        void handleRequest(
            dispatch,
            () =>
                apiRequestUploadQuizRound(
                    quizId,
                    answers.map(a => ({
                        answer: a.answer,
                        time: a.time,
                        timestamp: new Date(a.timestamp).toISOString(),
                    })),
                ),
            uploadQuizRoundAction,
            { id: quizId },
        )
            .catch((error: unknown) => {
                // The answers stay pending and can be uploaded again.
                console.warn('Could not upload the quiz answers', error);
            })
            .finally(() => dispatch(uploadQuizRounds(quizId, answers.length)));
    };
}

export function uploadRoundForSelectedQuiz(): AppThunkAction {
    return (dispatch, getState) => {
        const quizId = selectedQuizIdSelector(getState());
        if (quizId != null) {
            dispatch(uploadQuizRounds(quizId));
        }
    };
}

export function nextQuestionSelectedQuiz(): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const quizId = selectedQuizIdSelector(state);
        const questions = selectedQuizQuestionsSelector(state);
        if (!showAnswerSelector(state) || quizId == null || questions == null) {
            return;
        }

        const answersLength = selectedQuizYourAnswersIncludingPendingSelector(state).length;
        if (finishedQuizAnswersLength(answersLength, questions.length) === answersLength) {
            dispatch(uploadRoundForSelectedQuiz());
            dispatch(finishRoundQuiz(quizId));
        } else {
            dispatch(nextQuestionQuiz(quizId, Date.now()));
        }
    };
}

export function selectAnswerForSelectedQuiz(answerIndex: number): AppThunkAction {
    return (dispatch, getState) => {
        const state = getState();
        const quizId = selectedQuizIdSelector(state);
        if (showAnswerSelector(state) || quizId == null) {
            return;
        }

        dispatch(selectAnswerQuiz(quizId, answerIndex, Date.now()));
    };
}

export function searchUser(name: string): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiFindUser(name), findUserAction, { id: name });
    };
}

export function loadUserStats(): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiRequestStats(), loadStatsAction, undefined);
    };
}

export function loadFriendStats(): AppThunkAction {
    return dispatch => {
        void handleRequest(dispatch, () => apiRequestGameStats(), loadGameStatsAction, undefined);
    };
}
