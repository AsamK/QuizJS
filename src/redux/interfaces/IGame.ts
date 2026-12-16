import type { GameState, QuestionType } from '../../api/IApiGame';
import type { IApiOpponent } from '../../api/IApiOpponent';

export interface IGame {
    nounce: number;
    game_id: number;
    your_question_types: QuestionType[];
    opponent_answers: number[];
    your_answers: number[];
    opponent_question_types: QuestionType[];
    cat_choices: number[];
    is_image_question_disabled: boolean;
    timestamp: number | null;
    /** When the game was created, in ms since the epoch. */
    created_at: number;
    state: GameState;
    mode: 0;
    your_turn: boolean;
    /** When the player on turn was reminded to play, in ms since the epoch. */
    turn_reminder_at: number | null;
    /** The opponent is a bot whose turn has to be played by this client. */
    bot_turn: boolean;
    give_up_player_id: null;
    you_gave_up: boolean;
    opponent: IApiOpponent;
    rating_bonus: number;
}
