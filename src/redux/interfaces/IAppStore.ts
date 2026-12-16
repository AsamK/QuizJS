import type { QuestionType } from '../../api/IApiGame';
import type { IApiGameStats } from '../../api/IApiGameStats';
import type { IApiStats } from '../../api/IApiStats';
import type {
    IApiTeam,
    IApiTeamInvite,
    IApiTeamMessage,
    IApiTeamSummary,
} from '../../api/IApiTeam';
import type { LoadingState } from '../actions/requests.utils';

import type { ICategory } from './ICategory';
import type { IGame } from './IGame';
import type { IMessage } from './IMessage';
import type { IQuestion } from './IQuestion';
import type { IQuiz } from './IQuiz';
import type { IQuizAnswer } from './IQuizAnswer';
import type { IUser } from './IUser';
import type { IUserSearch } from './IUserSearch';

export interface IAppStore {
    entities: IStoreEntities;
    ui: IStoreUi;
}

export interface IStoreEntities {
    loadingStates: { [requestId: string]: LoadingState };
    categories: Map<number, ICategory>;
    friends: IUser[];
    user: IUser | null;
    userSearch: IUserSearch;
    gameQuestions: Map<number, number[]>;
    games: IGame[];
    questions: Map<number, IQuestion>;
    gameImageQuestions: Map<number, Map<number, number>>;
    messages: IMessage[];
    quizzes: IQuiz[];
    quizQuestions: Map<number, IQuestion>;
    userStats: IApiStats | null;
    friendStats: IApiGameStats | null;
    /** The own team; `null` if there is none or it isn't loaded yet. */
    team: IApiTeam | null;
    teamChat: ITeamChat;
    /** Received invites, and those to the own team. */
    teamInvites: IApiTeamInvite[];
    /** The team the user asked to join, while there is no answer. */
    teamRequest: IApiTeamSummary | null;
    teamSearch: ITeamSearch;
}

export interface ITeamChat {
    chatThreadId: string | null;
    messages: IApiTeamMessage[];
}

/** The last team search. */
export interface ITeamSearch {
    /** What was searched, empty for suggestions. */
    text: string;
    teams: IApiTeamSummary[];
}

export interface IGameState {
    current_answers_length: number;
    pendingAnswers: number[];
    pendingQuestionTypes: QuestionType[];
    selectedCategoryIndex: number | null;
    firstShownTimestamp: number | null;
    answeredTimestamp: number | null;
    pendingSelectedAnswer: number | null;
    pendingSelectedQuestionType: QuestionType | null;
}

export interface IQuizState {
    current_answers_length: number;
    pendingAnswers: IQuizAnswer[];
    firstShownTimestamp: number | null;
    answeredTimestamp: number | null;
}

export interface IStoreUi {
    showCreateNewGame: boolean;
    showProfile: boolean;
    showTeam: boolean;
    showTeamEditor: boolean;
    showTeamSearch: boolean;
    showAvatarEditor: boolean;
    /** Whose page is open; they may have been removed from the friends since. */
    selectedFriend: IUser | null;
    showAllQuizzes: boolean;
    selectedGameId: number | null;
    selectedQuizId: string | null;
    isPlaying: boolean;
    showAnswer: boolean;
    gameState: Map<number, IGameState>;
    quizState: Map<string, IQuizState>;
    loggedIn: boolean;
}
