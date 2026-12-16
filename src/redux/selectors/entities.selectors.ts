import { createSelector } from 'reselect';

import {
    loadChatAction,
    loadFriendsAction,
    loadGameListAction,
    loadGamesAction,
    loadQuizAction,
    loadQuizzesAction,
    loadTeamAction,
    loadTeamChatAction,
    loadTeamInvitesAction,
    loadTeamRequestAction,
    loadUserAction,
    loadUserProfileAction,
    searchTeamsAction,
} from '../actions/entities.actions';
import { LoadingState } from '../actions/requests.utils';
import type { IAppStore } from '../interfaces/IAppStore';

const entitiesSelector = (state: IAppStore) => state.entities;

export const loadingSelector = createSelector(entitiesSelector, entities => entities.loadingStates);

/** Request id prefixes of the loads the refresh button triggers. */
const REFRESH_REQUEST_PREFIXES = [
    loadUserAction,
    loadGameListAction,
    loadGamesAction,
    loadQuizzesAction,
    loadQuizAction,
    loadFriendsAction,
    loadUserProfileAction,
    loadChatAction,
    loadTeamAction,
    loadTeamChatAction,
    loadTeamInvitesAction,
    loadTeamRequestAction,
    searchTeamsAction,
].map(a => a.REQUEST);

export const refreshLoadingSelector = createSelector(loadingSelector, loadingStates =>
    Object.entries(loadingStates).some(
        ([requestId, state]) =>
            state === LoadingState.LOADING &&
            REFRESH_REQUEST_PREFIXES.some(prefix => requestId.startsWith(prefix)),
    ),
);

export const userSelector = createSelector(entitiesSelector, entities => entities.user);

export const userSearchSelector = createSelector(entitiesSelector, entities => entities.userSearch);

export const foundUserSelector = createSelector(
    entitiesSelector,
    entities => entities.userSearch.user,
);

/** The games as loaded; a new list only if a game changed. */
export const unsortedGamesSelector = createSelector(entitiesSelector, entities => entities.games);

export const gamesSelector = createSelector(unsortedGamesSelector, games =>
    [...games].sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0) || b.game_id - a.game_id),
);

export const friendsSelector = createSelector(entitiesSelector, entities => entities.friends);

export const gameQuestionsSelector = createSelector(
    entitiesSelector,
    entities => entities.gameQuestions,
);

export const gameImageQuestionsSelector = createSelector(
    entitiesSelector,
    entities => entities.gameImageQuestions,
);

export const questionsSelector = createSelector(entitiesSelector, entities => entities.questions);

export const categoriesSelector = createSelector(entitiesSelector, entities => entities.categories);

const unsortedQuizzesSelector = createSelector(entitiesSelector, entities => entities.quizzes);

export const quizzesSelector = createSelector(unsortedQuizzesSelector, quizzes =>
    [...quizzes].sort((a, b) => -a.pub_daterange.lower.localeCompare(b.pub_daterange.lower)),
);

export const quizQuestionsSelector = createSelector(
    entitiesSelector,
    entities => entities.quizQuestions,
);

export const messagesSelector = createSelector(entitiesSelector, entities => entities.messages);

export const userStatsSelector = createSelector(entitiesSelector, entities => entities.userStats);

export const friendStatsSelector = createSelector(
    entitiesSelector,
    entities => entities.friendStats,
);

/** The own team; `null` if there is none or it isn't loaded yet. */
export const teamSelector = createSelector(entitiesSelector, entities => entities.team);

export const teamChatSelector = createSelector(entitiesSelector, entities => entities.teamChat);

export const teamInvitesSelector = createSelector(
    entitiesSelector,
    entities => entities.teamInvites,
);

export const teamRequestSelector = createSelector(
    entitiesSelector,
    entities => entities.teamRequest,
);

export const teamSearchSelector = createSelector(entitiesSelector, entities => entities.teamSearch);
