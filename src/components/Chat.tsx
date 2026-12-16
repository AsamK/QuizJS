import React from 'react';
import { useSelector } from 'react-redux';

import type { IAppStore } from '../redux/interfaces/IAppStore';
import { userSelector } from '../redux/selectors/entities.selectors';
import { chatMessagesSelector, sendMessageLoadingSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { loadChat, sendMessage } from '../redux/thunks';

import { Messaging } from './Messaging';
import { useRefresh } from './utils';

interface IChatProps {
    /** The user to chat with. */
    userId: string;
}

/** The chat with another user. It is the same one in every game with them. */
export function Chat({ userId }: IChatProps): React.ReactElement<IChatProps> {
    const isSending = useSelector((state: IAppStore) => sendMessageLoadingSelector(state, userId));
    const messages = useSelector((state: IAppStore) => chatMessagesSelector(state, userId));
    const ownUser = useSelector(userSelector);

    const dispatch = useThunkDispatch();

    useRefresh(() => {
        dispatch(loadChat(userId));
    }, [userId]);

    return (
        <div className="qd-chat">
            Nachrichten:
            <Messaging
                messages={messages}
                ownUserId={ownUser?.user_id ?? ''}
                sendMessage={message => dispatch(sendMessage(userId, message))}
                isSending={isSending}
            />
        </div>
    );
}
