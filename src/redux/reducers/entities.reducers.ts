import type { IApiGame } from '../../api/IApiGame';
import type { IApiGameStats } from '../../api/IApiGameStats';
import type { IApiMessage } from '../../api/IApiMessage';
import type { IApiQuestion } from '../../api/IApiQuestion';
import type { IApiQuiz } from '../../api/IApiQuiz';
import type { IApiQuizQuestion } from '../../api/IApiQuizQuestion';
import type { IApiStats } from '../../api/IApiStats';
import type { IApiTeam, IApiTeamInvite, IApiTeamSummary } from '../../api/IApiTeam';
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
    INITIAL_MESSAGES,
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
import type { LoadingState } from '../actions/requests.utils';
import { getNextLoadingState } from '../actions/requests.utils';
import type { AppAction } from '../interfaces/AppAction';
import type { ITeamChat, ITeamSearch } from '../interfaces/IAppStore';
import type { ICategory } from '../interfaces/ICategory';
import type { IGame } from '../interfaces/IGame';
import type { IMessage } from '../interfaces/IMessage';
import type { IQuestion } from '../interfaces/IQuestion';
import type { IQuiz } from '../interfaces/IQuiz';
import type { IUser } from '../interfaces/IUser';
import type { IUserSearch } from '../interfaces/IUserSearch';
import { immutableModifyAtPosition, immutableReplaceAtPositionOrAppend } from '../utils';

export function loadingStates(
    state: { [requestId: string]: LoadingState } = {},
    action: AppAction,
): typeof state {
    if ('requestActionType' in action && 'requestId' in action) {
        const item = state[action.requestId];
        const nextState = getNextLoadingState(item, action.requestActionType);

        return {
            ...state,
            [action.requestId]: nextState,
        };
    }
    return state;
}

export function user(state: IUser | null = null, action: AppAction): typeof state {
    switch (action.type) {
        case loadUserAction.RESPONSE:
        case loginAction.RESPONSE:
        case createUserAction.RESPONSE:
            return action.response.user;
        case updateUserAction.RESPONSE:
            if (!state) {
                return state;
            }
            return {
                ...state,
                email: action.response.user.email,
                name: action.response.user.name,
            };
        case updateAvatarAction.RESPONSE:
            return state && { ...state, avatar_parts: action.response.avatar_parts };
        default:
            return state;
    }
}

export function friends(state: IUser[] = [], action: AppAction): typeof state {
    switch (action.type) {
        case loadFriendsAction.RESPONSE:
            return action.response.friends;
        case loadUserProfileAction.RESPONSE: {
            const { user: profile } = action.response;
            return profile && state.some(f => f.user_id === profile.user_id)
                ? state.map(f => (f.user_id === profile.user_id ? profile : f))
                : state;
        }
        case addFriendAction.RESPONSE: {
            if (state.some(f => f.user_id === action.requestInfo.id)) {
                // Prevent dupliate entry
                return state;
            }
            return [
                ...state,
                {
                    avatar_code: null,
                    avatar_parts: null,
                    blocked: null,
                    board_game_player: false,
                    email: null,
                    enough_questions: true,
                    name: action.requestInfo.name,
                    only_chat_with_friends: false,
                    q_reviewer: 0,
                    qc: false,
                    rating: null,
                    show_gift: false,
                    user_id: action.requestInfo.id,
                },
            ];
        }
        case removeFriendAction.RESPONSE: {
            return state.filter(f => f.user_id !== action.response.removed_id);
        }
        default:
            return state;
    }
}

const NO_USER_SEARCH: IUserSearch = { name: null, user: null };

/** The last user search. Answers to earlier searches can arrive later and are ignored. */
export function userSearch(state: IUserSearch = NO_USER_SEARCH, action: AppAction): typeof state {
    switch (action.type) {
        case findUserAction.REQUEST:
            return { ...state, name: action.requestInfo.id };
        case findUserAction.RESPONSE:
            return action.requestInfo.id === state.name
                ? { ...state, user: action.response.qdOpponent }
                : state;
        case findUserAction.ERROR:
            return action.requestInfo.id === state.name ? { ...state, user: null } : state;
        default:
            return state;
    }
}

const mapApiGameToGame = (game: IApiGame): IGame => ({
    cat_choices: game.cat_choices,
    created_at: game.created_at,
    game_id: game.game_id,
    give_up_player_id: game.give_up_player_id,
    is_image_question_disabled: game.is_image_question_disabled,
    mode: game.mode,
    nounce: game.nounce,
    opponent: game.opponent,
    opponent_answers: game.opponent_answers,
    opponent_question_types: game.opponent_question_types,
    rating_bonus: game.rating_bonus,
    state: game.state,
    timestamp:
        game.elapsed_min === 2880
            ? null
            : (Math.floor(Date.now() / 60 / 1000) - game.elapsed_min) * 60 * 1000,
    you_gave_up: game.you_gave_up,
    your_answers: game.your_answers,
    your_question_types: game.your_question_types,
    your_turn: game.your_turn,
    turn_reminder_at: game.turn_reminder_at,
    bot_turn: game.bot_turn,
});

/** Whether a response is older than the game we have: the backend never drops answers. */
const isOutdated = (game: IApiGame, current: IGame): boolean =>
    current.your_answers.length > game.your_answers.length ||
    current.opponent_answers.length > game.opponent_answers.length;

export function games(state: IGame[] = [], action: AppAction): typeof state {
    switch (action.type) {
        case loadGameListAction.RESPONSE:
            return action.response.games.map(game => {
                const oldGame = state.find(g => g.game_id === game.game_id);
                return oldGame && isOutdated(game, oldGame) ? oldGame : mapApiGameToGame(game);
            });
        case createGameAction.RESPONSE:
        case giveUpGameAction.RESPONSE:
        case uploadRoundAction.RESPONSE: {
            const game = action.response.game;
            const index = state.findIndex(g => g.game_id === game.game_id);
            return immutableReplaceAtPositionOrAppend(state, index, mapApiGameToGame(game));
        }
        case loadGamesAction.RESPONSE:
        case playBotTurnAction.RESPONSE: {
            let newState = state;
            for (const game of action.response.games) {
                const index = newState.findIndex(g => g.game_id === game.game_id);
                newState = immutableModifyAtPosition(newState, index, oldGame =>
                    isOutdated(game, oldGame) ? oldGame : mapApiGameToGame(game),
                );
            }
            return newState;
        }
        case declineGameAction.RESPONSE: {
            if (!action.response.t) {
                return state;
            }
            return state.filter(g => g.game_id !== action.requestInfo.id);
        }

        default:
            return state;
    }
}

export function gameQuestions(
    state: Map<number, number[]> = new Map(),
    action: AppAction,
): typeof state {
    switch (action.type) {
        case createGameAction.RESPONSE:
        case uploadRoundAction.RESPONSE: {
            const game = action.response.game;
            if (game.questions.length === 0) {
                return state;
            }
            const result = new Map(state);
            result.set(
                game.game_id,
                game.questions.map(q => q.q_id),
            );
            return result;
        }
        case loadGameListAction.RESPONSE:
        case loadGamesAction.RESPONSE:
        case playBotTurnAction.RESPONSE: {
            let result: typeof state | undefined;
            for (const game of action.response.games) {
                if (game.questions.length === 0) {
                    continue;
                }
                if (!result) {
                    result = new Map(state);
                }
                result.set(
                    game.game_id,
                    game.questions.map(q => q.q_id),
                );
            }
            return result || state;
        }
        default:
            return state;
    }
}

export function gameImageQuestions(
    state: Map<number, Map<number, number>> = new Map(),
    action: AppAction,
): typeof state {
    switch (action.type) {
        case createGameAction.RESPONSE:
        case uploadRoundAction.RESPONSE: {
            const game = action.response.game;
            if (game.image_questions.length === 0) {
                return state;
            }
            const result = new Map(state);
            result.set(
                game.game_id,
                game.image_questions.reduce(
                    (map, q) => map.set(q.index, q.question.q_id),
                    new Map<number, number>(),
                ),
            );
            return result;
        }
        case loadGameListAction.RESPONSE:
        case loadGamesAction.RESPONSE:
        case playBotTurnAction.RESPONSE: {
            let result: typeof state | undefined;
            for (const game of action.response.games) {
                if (game.image_questions.length === 0) {
                    continue;
                }
                if (!result) {
                    result = new Map(state);
                }
                result.set(
                    game.game_id,
                    game.image_questions.reduce(
                        (map, q) => map.set(q.index, q.question.q_id),
                        new Map<number, number>(),
                    ),
                );
            }
            return result || state;
        }
        default:
            return state;
    }
}

const mapApiQuestionToQuestion = (question: IApiQuestion): IQuestion => ({
    answer_time: question.answer_time,
    cat_id: question.cat_id,
    correct: question.correct,
    image_url: question.image_url,
    q_id: question.q_id,
    question: question.question,
    stats: question.stats,
    timestamp: new Date(question.timestamp).getTime(),
    wrong1: question.wrong1,
    wrong2: question.wrong2,
    wrong3: question.wrong3,
});

export function questions(
    state: Map<number, IQuestion> = new Map(),
    action: AppAction,
): typeof state {
    switch (action.type) {
        case createGameAction.RESPONSE:
        case uploadRoundAction.RESPONSE: {
            const game = action.response.game;
            if (game.questions.length === 0) {
                return state;
            }
            const result = new Map(state);
            for (const question of game.questions) {
                result.set(question.q_id, mapApiQuestionToQuestion(question));
            }
            for (const q of game.image_questions) {
                const question = q.question;
                result.set(question.q_id, mapApiQuestionToQuestion(question));
            }
            return result;
        }
        case loadGameListAction.RESPONSE:
        case loadGamesAction.RESPONSE:
        case playBotTurnAction.RESPONSE: {
            let result: typeof state | undefined;
            for (const game of action.response.games) {
                const questionHandlerFn = (question: IApiQuestion) => {
                    if (!result) {
                        result = new Map(state);
                    }
                    result.set(question.q_id, mapApiQuestionToQuestion(question));
                };
                for (const question of game.questions) {
                    questionHandlerFn(question);
                }
                for (const q of game.image_questions) {
                    questionHandlerFn(q.question);
                }
            }
            return result || state;
        }
        default:
            return state;
    }
}

export function categories(
    state: Map<number, ICategory> = new Map(),
    action: AppAction,
): typeof state {
    switch (action.type) {
        case createGameAction.RESPONSE:
        case uploadRoundAction.RESPONSE: {
            const game = action.response.game;
            if (game.questions.length === 0) {
                return state;
            }
            let result: typeof state | undefined;
            for (const question of game.questions) {
                if (state.has(question.cat_id) || (result && result.has(question.cat_id))) {
                    // Categories don't change, so we don't have to update here
                    continue;
                }
                if (!result) {
                    result = new Map(state);
                }
                result.set(question.cat_id, question.category);
            }
            return result || state;
        }
        case loadGameListAction.RESPONSE:
        case loadGamesAction.RESPONSE:
        case playBotTurnAction.RESPONSE: {
            let result: typeof state | undefined;
            for (const game of action.response.games) {
                for (const question of game.questions) {
                    if (state.has(question.cat_id) || (result && result.has(question.cat_id))) {
                        // Categories don't change, so we don't have to update here
                        continue;
                    }
                    if (!result) {
                        result = new Map(state);
                    }
                    result.set(question.cat_id, question.category);
                }
            }
            return result || state;
        }
        default:
            return state;
    }
}
const mapApiQuizToQuiz = (quiz: IApiQuiz): IQuiz => ({
    card_image: quiz.card_image,
    color: quiz.color,
    n_players: quiz.n_players,
    name: quiz.name,
    pub_daterange: quiz.pub_daterange,
    questions: quiz.questions.map(q => q.id),
    quiz_id: quiz.quiz_id,
    quiz_sponsor: quiz.quiz_sponsor,
    save_aggregated_stats: quiz.save_aggregated_stats,
    your_answers: {
        answers: quiz.your_answers.answers.map(a => ({
            answer: a.answer,
            time: a.time,
            timestamp: new Date(a.timestamp).getTime(),
        })),
        finish_date: quiz.your_answers.finish_date,
        give_up: quiz.your_answers.give_up,
    },
    your_ranking: quiz.your_ranking,
});

/** The quiz to keep: the response, unless it is older than the quiz we have. */
const mergeQuiz = (state: IQuiz[], response: IApiQuiz): IQuiz => {
    const current = state.find(q => q.quiz_id === response.quiz_id);
    return current && current.your_answers.answers.length > response.your_answers.answers.length
        ? current
        : mapApiQuizToQuiz(response);
};

export function quizzes(state: IQuiz[] = [], action: AppAction): typeof state {
    switch (action.type) {
        case loadQuizzesAction.RESPONSE:
            return action.response.quizzes.map(quiz => mergeQuiz(state, quiz));
        case uploadQuizRoundAction.RESPONSE:
        case loadQuizAction.RESPONSE: {
            const newQuiz = mergeQuiz(state, action.response.quiz);
            return immutableReplaceAtPositionOrAppend(
                state,
                state.findIndex(q => q.quiz_id === newQuiz.quiz_id),
                newQuiz,
            );
        }
        default:
            return state;
    }
}
const mapApiQuizQuestionToQuestion = (question: IApiQuizQuestion): IQuestion => ({
    answer_time: 20,
    cat_id: question.category.cat_id,
    correct: question.correct,
    image_url: question.image ? question.image.url_xhdpi : undefined,
    q_id: question.id,
    question: question.question,
    stats: question.stats,
    wrong1: question.wrong1,
    wrong2: question.wrong2,
    wrong3: question.wrong3,
});

export function quizQuestions(
    state: Map<number, IQuestion> = new Map(),
    action: AppAction,
): typeof state {
    switch (action.type) {
        case loadQuizzesAction.RESPONSE: {
            let result: typeof state | undefined;
            const questionHandlerFn = (question: IApiQuizQuestion) => {
                if (!result) {
                    result = new Map(state);
                }
                result.set(question.id, mapApiQuizQuestionToQuestion(question));
            };
            for (const quiz of action.response.quizzes) {
                for (const question of quiz.questions) {
                    questionHandlerFn(question);
                }
            }
            return result || state;
        }
        default:
            return state;
    }
}

const mapApiMessageToMessage = (message: IApiMessage): IMessage => ({
    created_at: message.created_at,
    from: String(message.from),
    to: String(message.to),
    id: message.id,
    text: message.text,
});

export function messages(state: IMessage[] = [], action: AppAction): typeof state {
    switch (action.type) {
        case INITIAL_MESSAGES:
            return action.messages;
        case createGameAction.RESPONSE:
        case giveUpGameAction.RESPONSE:
        case uploadRoundAction.RESPONSE: {
            const newState = [...state];
            for (const message of action.response.game.messages) {
                if (state.some(m => m.id === message.id)) {
                    continue;
                }
                newState.push(mapApiMessageToMessage(message));
            }
            return newState;
        }
        case loadChatAction.RESPONSE:
        case sendMessageAction.RESPONSE: {
            const newState = [...state];
            for (const message of action.response.m) {
                if (state.some(m => m.id === message.id)) {
                    continue;
                }
                newState.push(mapApiMessageToMessage(message));
            }
            return newState;
        }
        default:
            return state;
    }
}

export function userStats(state: IApiStats | null = null, action: AppAction): typeof state {
    switch (action.type) {
        case loadStatsAction.RESPONSE:
            return action.response;
        default:
            return state;
    }
}

export function friendStats(state: IApiGameStats | null = null, action: AppAction): typeof state {
    switch (action.type) {
        case loadGameStatsAction.RESPONSE:
            return action.response;
        default:
            return state;
    }
}

export function team(state: IApiTeam | null = null, action: AppAction): typeof state {
    switch (action.type) {
        case loadTeamAction.RESPONSE:
        case changeTeamAction.RESPONSE:
        case acceptTeamInviteAction.RESPONSE:
            return action.response.team;
        default:
            return state;
    }
}

const NO_TEAM_CHAT: ITeamChat = { chatThreadId: null, messages: [] };

export function teamChat(state: ITeamChat = NO_TEAM_CHAT, action: AppAction): typeof state {
    switch (action.type) {
        case loadTeamChatAction.RESPONSE:
        case sendTeamMessageAction.RESPONSE: {
            const { messages: loaded } = action.response;
            const chatThreadId = action.requestInfo.id;
            // Keep what we have: a response can be older than a message sent meanwhile.
            const known = state.chatThreadId === chatThreadId ? state.messages : [];
            return {
                chatThreadId,
                messages: [...known, ...loaded.filter(m => known.every(k => k.id !== m.id))],
            };
        }
        default:
            return state;
    }
}

export function teamInvites(state: IApiTeamInvite[] = [], action: AppAction): typeof state {
    switch (action.type) {
        case loadTeamInvitesAction.RESPONSE:
            return action.response.invites;
        case acceptTeamInviteAction.RESPONSE:
        case declineTeamInviteAction.RESPONSE:
            return state.filter(invite => invite.team_id !== action.requestInfo.id);
        case withdrawTeamInviteAction.RESPONSE: {
            const { id, teamId, inviterIds } = action.requestInfo;
            return state.filter(
                invite =>
                    invite.invitee.user_id !== id ||
                    invite.team_id !== teamId ||
                    !inviterIds.includes(invite.inviter_id),
            );
        }
        default:
            return state;
    }
}

export function teamRequest(state: IApiTeamSummary | null = null, action: AppAction): typeof state {
    switch (action.type) {
        case loadTeamRequestAction.RESPONSE:
        case changeTeamRequestAction.RESPONSE:
            return action.response.request;
        case loadTeamAction.RESPONSE:
        case changeTeamAction.RESPONSE:
        case acceptTeamInviteAction.RESPONSE:
            // Somebody in a team doesn't wait for another one.
            return action.response.team ? null : state;
        default:
            return state;
    }
}

const NO_TEAM_SEARCH: ITeamSearch = { text: '', teams: [] };

/** Answers to earlier searches can arrive later and are ignored. */
export function teamSearch(state: ITeamSearch = NO_TEAM_SEARCH, action: AppAction): typeof state {
    switch (action.type) {
        case searchTeamsAction.REQUEST:
            return action.requestInfo.id === state.text
                ? state
                : { text: action.requestInfo.id, teams: [] };
        case searchTeamsAction.RESPONSE:
            return action.requestInfo.id === state.text
                ? { ...state, teams: action.response.teams }
                : state;
        default:
            return state;
    }
}
