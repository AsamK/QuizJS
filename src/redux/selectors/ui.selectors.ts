import { createSelector } from 'reselect';

import type { RandomOpponent } from '../../api/api';
import type { IApiTeamInvite } from '../../api/IApiTeam';
import type { IApiUser } from '../../api/IApiUser';
import { GameState } from '../../api/IApiGame';
import { CATEGORIES_PER_ROUND, QUESTIONS_PER_ROUND } from '../../consts';
import {
    acceptTeamInviteAction,
    addFriendAction,
    changeTeamAction,
    changeTeamRequestAction,
    createGameAction,
    declineGameAction,
    declineTeamInviteAction,
    giveUpGameAction,
    findUserAction,
    inviteToTeamAction,
    removeFriendAction,
    searchTeamsAction,
    sendMessageAction,
    sendTeamMessageAction,
    uploadQuizRoundAction,
    uploadRoundAction,
    withdrawTeamInviteAction,
} from '../actions/entities.actions';
import { LoadingState } from '../actions/requests.utils';
import type { IAppStore, IGameState, IQuizState } from '../interfaces/IAppStore';
import type { ICategory } from '../interfaces/ICategory';
import type { IGameRoundState } from '../interfaces/IGameRoundState';
import { AnswerType } from '../interfaces/IGameRoundState';
import type { IChatItem } from '../interfaces/IChatItem';
import type { IMessage } from '../interfaces/IMessage';
import type { IQuestion } from '../interfaces/IQuestion';
import type { IQuizAnswer } from '../interfaces/IQuizAnswer';
import type { IUserSearch } from '../interfaces/IUserSearch';
import { isTeamEvent, teamEventText } from '../../utils/teamEvents';
import { quoteUserName } from '../../utils/userName';
import { MainView } from '../MainView';
import {
    finishedQuizAnswersLength,
    getGameStateOrDefault,
    getOpponentAnswerIndexByPercentage,
    getQuizStateOrDefault,
    isGameOutdated,
    isGameRunning,
    isTurnOver,
} from '../utils';

import {
    categoriesSelector,
    friendsSelector,
    gameImageQuestionsSelector,
    gameQuestionsSelector,
    gamesSelector,
    loadingSelector,
    messagesSelector,
    questionsSelector,
    quizQuestionsSelector,
    quizzesSelector,
    teamChatSelector,
    teamInvitesSelector,
    teamSearchSelector,
    teamSelector,
    userSearchSelector,
    userSelector,
} from './entities.selectors';

const uiSelector = (state: IAppStore) => state.ui;

export const loggedInSelector = createSelector(uiSelector, ui => ui.loggedIn);

export const showCreateNewGameSelector = createSelector(uiSelector, ui => ui.showCreateNewGame);

export const showProfileSelector = createSelector(uiSelector, ui => ui.showProfile);
export const showTeamSelector = createSelector(uiSelector, ui => ui.showTeam);
export const showTeamEditorSelector = createSelector(uiSelector, ui => ui.showTeamEditor);
export const showTeamSearchSelector = createSelector(uiSelector, ui => ui.showTeamSearch);
export const showAvatarEditorSelector = createSelector(uiSelector, ui => ui.showAvatarEditor);

/** The user whose page is open; not necessarily a friend. */
export const selectedFriendSelector = createSelector(uiSelector, ui => ui.selectedFriend);

export const showAllQuizzesSelector = createSelector(uiSelector, ui => ui.showAllQuizzes);

export const selectedGameIdSelector = createSelector(uiSelector, ui => ui.selectedGameId);

export const selectedGameSelector = createSelector(
    selectedGameIdSelector,
    gamesSelector,
    (gameId, games) => games.find(g => g.game_id === gameId) || null,
);

export const selectedGameQuestionsSelector = createSelector(
    selectedGameSelector,
    gameQuestionsSelector,
    gameImageQuestionsSelector,
    questionsSelector,
    (game, gameToQuestionIds, gameToImageQuestions, questions): IQuestion[] | null => {
        if (!game) {
            return null;
        }

        const gameQuestionIds = gameToQuestionIds.get(game.game_id);
        if (!gameQuestionIds) {
            return null;
        }

        const gameImageQuestions = gameToImageQuestions.get(game.game_id);
        let invalidState = false;
        const gameQuestions = gameQuestionIds.map((id, index) => {
            const imageId = gameImageQuestions ? gameImageQuestions.get(index) : null;
            if (imageId != null) {
                id = imageId;
            }
            const q = questions.get(id);
            if (!q) {
                console.error(`INVALID STATE: Game question ${id} not found`);
                invalidState = true;
            }
            return q;
        });
        if (invalidState) {
            return null;
        }

        // cast the undefined away, as that's already checked by invalidState
        return gameQuestions as IQuestion[];
    },
);

const userIdParameter = (_state: IAppStore, userId: string) => userId;

export const isFriendSelector = createSelector(
    friendsSelector,
    userIdParameter,
    (friends, userId): boolean => friends.some(f => f.user_id === userId),
);

export const addFriendLoadingSelector = createSelector(
    loadingSelector,
    userIdParameter,
    (loadingStates, userId): boolean =>
        addFriendAction.getLoadingState(loadingStates, userId) === LoadingState.LOADING,
);

export const removeFriendLoadingSelector = createSelector(
    loadingSelector,
    userIdParameter,
    (loadingStates, userId): boolean =>
        removeFriendAction.getLoadingState(loadingStates, userId) === LoadingState.LOADING,
);

/** Who a game is being created with. */
type GameCreation = { opponent: RandomOpponent } | { opponent: 'user'; userId: string };

/** The game creation in progress, or null if there is none. */
export const gameCreationSelector = createSelector(
    loadingSelector,
    (loadingStates): GameCreation | null => {
        const request = Object.entries(loadingStates).find(
            ([requestId, state]) =>
                state === LoadingState.LOADING && requestId.startsWith(createGameAction.REQUEST),
        );
        if (!request) {
            return null;
        }
        // The id is the kind of random opponent or the id of a specific user.
        const id = request[0].slice(createGameAction.REQUEST.length);
        return id === 'human' || id === 'bot' ? { opponent: id } : { opponent: 'user', userId: id };
    },
);

export const selectedGameCreateLoadingSelector = createSelector(
    selectedGameSelector,
    loadingSelector,
    (game, loadingStates): boolean => {
        if (!game) {
            return false;
        }
        return (
            createGameAction.getLoadingState(loadingStates, game.opponent.user_id) ===
            LoadingState.LOADING
        );
    },
);

export const selectedGameGiveUpLoadingSelector = createSelector(
    selectedGameSelector,
    loadingSelector,
    (game, loadingStates): boolean => {
        if (!game) {
            return false;
        }
        return (
            declineGameAction.getLoadingState(loadingStates, game.game_id) ===
                LoadingState.LOADING ||
            giveUpGameAction.getLoadingState(loadingStates, game.game_id) === LoadingState.LOADING
        );
    },
);

export const isPlayingSelector = createSelector(uiSelector, ui => ui.isPlaying);
export const showAnswerSelector = createSelector(uiSelector, ui => ui.showAnswer);

export const gameIdToGameStateSelector = createSelector(uiSelector, ui => ui.gameState);

export const selectedGameStateSelector = createSelector(
    gameIdToGameStateSelector,
    selectedGameIdSelector,
    (map, gameId): IGameState => {
        return getGameStateOrDefault(map, gameId);
    },
);

export const selectedGameShouldUpload = createSelector(
    selectedGameSelector,
    selectedGameStateSelector,
    selectedGameQuestionsSelector,
    (game, gameState, questions) => {
        if (game == null || !isGameRunning(game) || gameState.pendingAnswers.length === 0) {
            return false;
        }

        const questionsCount =
            questions == null ? QUESTIONS_PER_ROUND * CATEGORIES_PER_ROUND * 6 : questions.length;
        const pendingAnswersLength =
            gameState.pendingAnswers.length + (gameState.pendingSelectedAnswer === null ? 0 : 1);

        return isTurnOver(game, game.your_answers.length + pendingAnswersLength, questionsCount);
    },
);

/** Whether the selected game has to be loaded again before it can be played. */
export const selectedGameIsOutdatedSelector = createSelector(
    selectedGameSelector,
    selectedGameStateSelector,
    (game, gameState) => game != null && isGameOutdated(game, gameState),
);

export const selectedGameExistsRunningGameWithPlayer = createSelector(
    selectedGameSelector,
    gamesSelector,
    (game, games) => {
        if (
            game !== null &&
            games.some(
                g =>
                    g.opponent.user_id === game.opponent.user_id &&
                    g.state !== GameState.FINISHED &&
                    g.state !== GameState.ELAPSED &&
                    g.state !== GameState.GAVE_UP,
            )
        ) {
            return true;
        }
        return false;
    },
);

export const selectedGameYourAnswersIncludingPendingSelector = createSelector(
    selectedGameSelector,
    selectedGameStateSelector,
    (game, gameState): number[] => {
        if (!game) {
            return [];
        }
        return [...game.your_answers, ...gameState.pendingAnswers];
    },
);

export const roundIndexSelector = createSelector(
    selectedGameYourAnswersIncludingPendingSelector,
    yourAnswers => {
        return Math.trunc(yourAnswers.length / QUESTIONS_PER_ROUND);
    },
);

const questionRoundOffsetSelector = createSelector(roundIndexSelector, roundIndex =>
    roundIndex == null ? null : roundIndex * QUESTIONS_PER_ROUND * CATEGORIES_PER_ROUND,
);

export const selectedGameCategoryIndicesSelector = createSelector(
    selectedGameSelector,
    selectedGameStateSelector,
    (game, gameState) => {
        if (game == null) {
            return null;
        }

        return gameState.selectedCategoryIndex == null
            ? game.cat_choices
            : [...game.cat_choices, gameState.selectedCategoryIndex];
    },
);

export const selectedGameCategoryIndex = createSelector(
    selectedGameCategoryIndicesSelector,
    roundIndexSelector,
    (catChoices, roundIndex) => {
        if (catChoices == null || roundIndex == null) {
            return null;
        }

        return catChoices[roundIndex];
    },
);

export const selectedGameCategoriesForSelectionSelector = createSelector(
    selectedGameQuestionsSelector,
    questionRoundOffsetSelector,
    categoriesSelector,
    (questions, questionRoundOffset, categories): ICategory[] | null => {
        if (questions == null || questionRoundOffset == null) {
            return null;
        }
        return (
            [
                questions[questionRoundOffset + 0],
                questions[questionRoundOffset + 3],
                questions[questionRoundOffset + 6],
            ]
                // the categories do definitely exist here
                .map(q => categories.get(q.cat_id)!)
        );
    },
);

export const selectedGameQuestionIndexForAnswersSelector = createSelector(
    selectedGameYourAnswersIncludingPendingSelector,
    selectedGameStateSelector,
    (yourAnswers, gameState): number => {
        return yourAnswers.length - 1 + (gameState.pendingSelectedAnswer === null ? 0 : 1);
    },
);

export const selectedGameQuestionIndexSelector = createSelector(
    questionRoundOffsetSelector,
    selectedGameCategoryIndex,
    selectedGameStateSelector,
    (questionRoundOffset, categoryIndex, gameState) => {
        if (questionRoundOffset == null || categoryIndex == null) {
            return null;
        }
        return (
            questionRoundOffset +
            categoryIndex * QUESTIONS_PER_ROUND +
            (gameState.pendingAnswers.length % QUESTIONS_PER_ROUND)
        );
    },
);

export const selectedGameQuestionSelector = createSelector(
    selectedGameQuestionIndexSelector,
    selectedGameQuestionsSelector,
    (questionIndex, questions) => {
        if (questionIndex == null || questions == null) {
            return null;
        }

        return questions[questionIndex] || null;
    },
);

export const selectedGameCategory = createSelector(
    selectedGameQuestionSelector,
    categoriesSelector,
    (question, categories): ICategory | null => {
        if (categories == null || question == null) {
            return null;
        }
        return categories.get(question.cat_id) || null;
    },
);

function getAnswerType(answer: number): AnswerType {
    switch (answer) {
        case 0:
            return AnswerType.CORRECT;
        case 1:
            return AnswerType.WRONG1;
        case 2:
            return AnswerType.WRONG2;
        case 3:
            return AnswerType.WRONG3;
        case 9:
            return AnswerType.TIME_ELAPSED;
        default:
            return AnswerType.INVALID;
    }
}

export const selectedGameRoundStateSelector = createSelector(
    selectedGameSelector,
    selectedGameCategoryIndicesSelector,
    selectedGameYourAnswersIncludingPendingSelector,
    selectedGameQuestionsSelector,
    categoriesSelector,
    (game, catChoices, allYourAnswers, questions, categories): IGameRoundState[] => {
        if (!game || !catChoices) {
            return [];
        }
        const result = [];
        const roundCount = questions
            ? Math.ceil(questions.length / QUESTIONS_PER_ROUND / CATEGORIES_PER_ROUND)
            : Math.max(catChoices.length, 6);
        for (let i = 0; i < roundCount; i++) {
            const catId =
                !questions || catChoices.length <= i
                    ? null
                    : questions[
                          i * QUESTIONS_PER_ROUND * CATEGORIES_PER_ROUND +
                              catChoices[i] * CATEGORIES_PER_ROUND
                      ].cat_id;
            const yourAnswers = allYourAnswers
                .slice(i * QUESTIONS_PER_ROUND, i * QUESTIONS_PER_ROUND + QUESTIONS_PER_ROUND)
                .map(getAnswerType);
            result.push({
                category: catId == null ? null : categories.get(catId) || null,
                opponentAnswers: game.opponent_answers
                    .slice(i * QUESTIONS_PER_ROUND, i * QUESTIONS_PER_ROUND + QUESTIONS_PER_ROUND)
                    .map((answer, index) =>
                        index >= yourAnswers.length ? AnswerType.HIDDEN : getAnswerType(answer),
                    ),
                yourAnswers,
            });
        }
        return result;
    },
);

/** The chat with a user, oldest message first. */
export const chatMessagesSelector = createSelector(
    messagesSelector,
    userIdParameter,
    (messages, userId): IMessage[] =>
        messages
            .filter(m => m.from === userId || m.to === userId)
            .sort((a, b) => a.created_at.localeCompare(b.created_at)),
);

export const sendMessageLoadingSelector = createSelector(
    loadingSelector,
    userIdParameter,
    (loadingStates, userId): boolean =>
        sendMessageAction.getLoadingState(loadingStates, userId) === LoadingState.LOADING,
);

/** The team chat: the messages and what happened in the team, in any order. */
export const teamChatItemsSelector = createSelector(
    teamSelector,
    teamChatSelector,
    (team, chat): IChatItem[] => {
        if (!team) {
            return [];
        }
        const names = new Map(Object.entries(team.former_member_names));
        for (const { user } of team.members) {
            names.set(user.user_id, user.name);
        }
        const nameOf = (userId: string, format = (userName: string) => userName) => {
            const name = names.get(userId);
            return name == null ? 'Ehemaliges Mitglied' : format(name);
        };
        const messages = chat.chatThreadId === team.chat_thread_id ? chat.messages : [];
        return [...team.events, ...messages].flatMap((message): IChatItem[] => {
            if (!isTeamEvent(message.text)) {
                return [{ ...message, sender: nameOf(message.from) }];
            }
            const text = teamEventText(message.text, message.from, userId =>
                nameOf(userId, quoteUserName),
            );
            return text == null ? [] : [{ ...message, text, isEvent: true }];
        });
    },
);

/** The teams the user is invited to, each with all invites to it. */
export const receivedTeamInvitesSelector = createSelector(
    teamInvitesSelector,
    userSelector,
    (invites, user): IApiTeamInvite[][] => {
        const byTeam = new Map<string, IApiTeamInvite[]>();
        for (const invite of invites) {
            if (invite.invitee.user_id === user?.user_id) {
                byTeam.set(invite.team_id, [...(byTeam.get(invite.team_id) ?? []), invite]);
            }
        }
        return [...byTeam.values()];
    },
);

export interface ITeamInvitee {
    user: IApiUser;
    /** Who sent the invites that the own user may withdraw. */
    withdrawableInviterIds: string[];
}

/**
 * The users with an open invite to the own team, each once even if several members invited
 * them. The captain and the moderators may withdraw all invites, others only their own.
 */
export const teamInviteesSelector = createSelector(
    teamInvitesSelector,
    teamSelector,
    userSelector,
    (invites, team, ownUser): ITeamInvitee[] => {
        const ownUserId = ownUser?.user_id ?? '';
        const canWithdrawAll =
            team?.captain_id === ownUserId || team?.moderator_ids.includes(ownUserId) === true;
        const memberIds = new Set(team?.members.map(({ user }) => user.user_id));
        const invitees = new Map<string, ITeamInvitee>();
        for (const { team_id, inviter_id, invitee } of invites) {
            if (team_id === team?.team_id && !memberIds.has(invitee.user_id)) {
                invitees.set(invitee.user_id, {
                    user: invitee,
                    withdrawableInviterIds: [
                        ...(invitees.get(invitee.user_id)?.withdrawableInviterIds ?? []),
                        ...(canWithdrawAll || inviter_id === ownUserId ? [inviter_id] : []),
                    ],
                });
            }
        }
        return [...invitees.values()];
    },
);

/** Whether a user has an open invite to the own team. */
export const isInvitedToTeamSelector = createSelector(
    teamInvitesSelector,
    teamSelector,
    userIdParameter,
    (invites, team, userId): boolean =>
        invites.some(i => i.invitee.user_id === userId && i.team_id === team?.team_id),
);

export const inviteToTeamLoadingSelector = createSelector(
    loadingSelector,
    userIdParameter,
    (loadingStates, userId): boolean =>
        inviteToTeamAction.getLoadingState(loadingStates, userId) === LoadingState.LOADING,
);

export const withdrawTeamInviteLoadingSelector = createSelector(
    loadingSelector,
    userIdParameter,
    (loadingStates, userId): boolean =>
        withdrawTeamInviteAction.getLoadingState(loadingStates, userId) === LoadingState.LOADING,
);

/** Whether an invite to any team is being accepted or declined. */
export const answerTeamInviteLoadingSelector = createSelector(
    loadingSelector,
    teamInvitesSelector,
    (loadingStates, invites): boolean =>
        invites.some(({ team_id }) =>
            [acceptTeamInviteAction, declineTeamInviteAction].some(
                action => action.getLoadingState(loadingStates, team_id) === LoadingState.LOADING,
            ),
        ),
);

/** The last user search, or `null` while there is no answer to it. */
export const finishedUserSearchSelector = createSelector(
    loadingSelector,
    userSearchSelector,
    (loadingStates, search): IUserSearch | null =>
        search.name != null &&
        findUserAction.getLoadingState(loadingStates, search.name) === LoadingState.LOADING
            ? null
            : search,
);

export const searchTeamsLoadingSelector = createSelector(
    loadingSelector,
    teamSearchSelector,
    (loadingStates, { text }): boolean =>
        searchTeamsAction.getLoadingState(loadingStates, text) === LoadingState.LOADING,
);

/** Whether any change of the own team, or of a request to join one, is in progress. */
export const changeTeamLoadingSelector = createSelector(loadingSelector, (loadingStates): boolean =>
    Object.entries(loadingStates).some(
        ([requestId, state]) =>
            state === LoadingState.LOADING &&
            [changeTeamAction, changeTeamRequestAction].some(action =>
                requestId.startsWith(action.REQUEST),
            ),
    ),
);

export const sendTeamMessageLoadingSelector = createSelector(
    loadingSelector,
    teamSelector,
    (loadingStates, team): boolean =>
        team?.chat_thread_id != null &&
        sendTeamMessageAction.getLoadingState(loadingStates, team.chat_thread_id) ===
            LoadingState.LOADING,
);

export const selectedQuizIdSelector = createSelector(uiSelector, ui => ui.selectedQuizId);

export const selectedQuizSelector = createSelector(
    selectedQuizIdSelector,
    quizzesSelector,
    (quizId, quizzes) => quizzes.find(q => q.quiz_id === quizId) || null,
);

export const selectedQuizQuestionsSelector = createSelector(
    selectedQuizSelector,
    quizQuestionsSelector,
    (quiz, questions): IQuestion[] | null => {
        if (!quiz) {
            return null;
        }

        let invalidState = false;
        const quizQuestions = quiz.questions.map(id => {
            const q = questions.get(id);
            if (!q) {
                console.error(`INVALID STATE: Quiz question ${id} not found`);
                invalidState = true;
            }
            return q;
        });
        if (invalidState) {
            return null;
        }

        // cast the undefined away, as that's already checked by invalidState
        return quizQuestions as IQuestion[];
    },
);

export const quizIdToQuizStateSelector = createSelector(uiSelector, ui => ui.quizState);

export const selectedQuizStateSelector = createSelector(
    quizIdToQuizStateSelector,
    selectedQuizIdSelector,
    (map, quizId): IQuizState => {
        return getQuizStateOrDefault(map, quizId);
    },
);
export const selectedQuizYourAnswersIncludingPendingSelector = createSelector(
    selectedQuizSelector,
    selectedQuizStateSelector,
    (quiz, quizState): IQuizAnswer[] => {
        if (!quiz) {
            return [];
        }
        return [...quiz.your_answers.answers, ...quizState.pendingAnswers];
    },
);

export const selectedQuizQuestionIndexSelector = createSelector(
    selectedQuizYourAnswersIncludingPendingSelector,
    showAnswerSelector,
    // While the answer is shown, the question is the one answered last.
    (yourAnswers, showAnswer) => yourAnswers.length - (showAnswer ? 1 : 0),
);

/** Whether finished rounds of the quiz are not uploaded yet. */
export const selectedQuizShouldUploadSelector = createSelector(
    selectedQuizSelector,
    selectedQuizYourAnswersIncludingPendingSelector,
    (quiz, yourAnswers): boolean =>
        quiz != null &&
        quiz.your_answers.finish_date == null &&
        finishedQuizAnswersLength(yourAnswers.length, quiz.questions.length) >
            quiz.your_answers.answers.length,
);

export const uploadQuizRoundLoadingSelector = createSelector(
    loadingSelector,
    selectedQuizIdSelector,
    (loadingStates, quizId): boolean =>
        quizId != null &&
        uploadQuizRoundAction.getLoadingState(loadingStates, quizId) === LoadingState.LOADING,
);

export const selectedQuizQuestionSelector = createSelector(
    selectedQuizQuestionIndexSelector,
    selectedQuizQuestionsSelector,
    (questionIndex, questions) => {
        if (questions == null) {
            return null;
        }

        return questions[questionIndex] || null;
    },
);

export const selectedQuizRoundStateSelector = createSelector(
    selectedQuizSelector,
    selectedQuizStateSelector,
    selectedQuizQuestionsSelector,
    (quiz, quizState, questions): IGameRoundState[] => {
        if (!quiz || !questions) {
            return [];
        }
        const result = [];
        const roundCount = questions.length / QUESTIONS_PER_ROUND;
        const yourAnswers = [...quiz.your_answers.answers, ...quizState.pendingAnswers].map(a =>
            getAnswerType(a.answer),
        );
        const opponentAnswers = questions.map((q, index) => {
            return index >= yourAnswers.length
                ? AnswerType.HIDDEN
                : getAnswerType(getOpponentAnswerIndexByPercentage(q));
        });
        for (let i = 0; i < roundCount; i++) {
            result.push({
                category: null,
                opponentAnswers: opponentAnswers.slice(
                    i * QUESTIONS_PER_ROUND,
                    i * QUESTIONS_PER_ROUND + QUESTIONS_PER_ROUND,
                ),
                yourAnswers: yourAnswers.slice(
                    i * QUESTIONS_PER_ROUND,
                    i * QUESTIONS_PER_ROUND + QUESTIONS_PER_ROUND,
                ),
            });
        }
        return result;
    },
);

// Routing
export const mainViewSelector = createSelector(
    isPlayingSelector,
    selectedGameCategoryIndex,
    selectedGameSelector,
    selectedQuizSelector,
    showCreateNewGameSelector,
    showProfileSelector,
    showAvatarEditorSelector,
    showTeamSelector,
    showTeamEditorSelector,
    showTeamSearchSelector,
    selectedFriendSelector,
    (
        isPlaying,
        categoryIndex,
        game,
        quiz,
        showCreateNewGame,
        showProfile,
        showAvatarEditor,
        showTeam,
        showTeamEditor,
        showTeamSearch,
        friend,
    ) => {
        if (showCreateNewGame) {
            return MainView.CREATE_GAME;
        }
        if (showProfile && showAvatarEditor) {
            return MainView.AVATAR_EDITOR;
        }
        // Opened from the profile or the team, which is open below.
        if (showTeamEditor) {
            return MainView.TEAM_EDITOR;
        }
        if (friend) {
            return MainView.FRIEND;
        }
        if (showTeamSearch) {
            return MainView.TEAM_SEARCH;
        }
        // Opened from the start screen or the profile.
        if (showTeam) {
            return MainView.TEAM;
        }
        if (showProfile) {
            return MainView.PROFILE;
        }
        if (game && game.game_id != null) {
            if (!game.your_turn || !isPlaying) {
                return MainView.GAME;
            }
            if (categoryIndex == null) {
                return MainView.SELECT_CATEGORY;
            }
            return MainView.GAME_INTERROGATION;
        } else if (quiz) {
            if (!isPlaying) {
                return MainView.QUIZ;
            }
            return MainView.QUIZ_INTERROGATION;
        } else {
            return MainView.START;
        }
    },
);

/** The user whose chat is on screen, or null if there is none. */
export const shownChatUserIdSelector = createSelector(
    mainViewSelector,
    selectedGameSelector,
    selectedFriendSelector,
    (mainView, game, friend): string | null => {
        switch (mainView) {
            case MainView.GAME:
                return game?.opponent.user_id || null;
            case MainView.FRIEND:
                return friend?.user_id ?? null;
            default:
                return null;
        }
    },
);

export const uploadRoundLoadingSelector = createSelector(
    loadingSelector,
    selectedGameIdSelector,
    (loadingStates, gameId) =>
        gameId == null
            ? false
            : uploadRoundAction.getLoadingState(loadingStates, gameId.toString()) ===
              LoadingState.LOADING,
);
