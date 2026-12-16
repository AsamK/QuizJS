import type { IOpponent } from './IOpponent';

export interface IUserSearch {
    /** The name searched for last. */
    name: string | null;
    /** The user found last; `null` if there is none. */
    user: IOpponent | null;
}
