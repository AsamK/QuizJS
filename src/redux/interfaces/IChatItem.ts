import type { IMessage } from './IMessage';

/** One line of a chat on screen. */
export interface IChatItem extends Omit<IMessage, 'to'> {
    /** Name of the sender, where it isn't clear who that is. */
    sender?: string;
    /** Something that happened, as opposed to a message somebody wrote. */
    isEvent?: boolean;
}
