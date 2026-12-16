import type { IApiAvatarPart } from '../../api/IApiAvatarPart';

export interface IUser {
    avatar_code: string | null;
    avatar_parts: IApiAvatarPart[] | null;
    blocked: null;
    board_game_player: boolean;
    email: string | null;
    enough_questions: boolean;
    name: string;
    only_chat_with_friends: boolean;
    q_reviewer: number;
    qc: boolean;
    /** `null` if unknown. */
    rating: number | null;
    show_gift: boolean;
    user_id: string;
}
