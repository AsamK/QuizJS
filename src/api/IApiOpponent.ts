import type { IApiAvatarPart } from './IApiAvatarPart';

export interface IApiOpponent {
    user_id: string;
    name: string;
    avatar_code: string;
    avatar_parts: IApiAvatarPart[] | null;
    rating: number;
    n_approved_questions: number;
}
