import React from 'react';

import type { IChatItem } from '../redux/interfaces/IChatItem';
import { displayUserName } from '../utils/userName';

import { Button } from './Button';
import './Messaging.css';

interface IMessagesProps {
    isSending: boolean;
    messages: IChatItem[];
    ownUserId: string;
    sendMessage: (message: string) => void;
}

export function Messaging({
    isSending,
    messages,
    ownUserId,
    sendMessage,
}: IMessagesProps): React.ReactElement<IMessagesProps> {
    const [newMessage, setNewMessage] = React.useState('');

    const sortedMessages = [...messages];
    sortedMessages.sort((a, b) =>
        a.created_at > b.created_at ? -1 : b.created_at > a.created_at ? 1 : 0,
    );

    return (
        <div className="qd-messaging">
            <form
                className="qd-messaging_send"
                onSubmit={e => {
                    sendMessage(newMessage);
                    setNewMessage('');
                    e.preventDefault();
                }}
            >
                <input
                    className="qd-messaging_text"
                    type="text"
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                />
                <Button type="submit" showLoadingIndicator={isSending}>
                    Senden
                </Button>
            </form>
            <div className="qd-messaging_messages">
                {sortedMessages.map(message => (
                    <div
                        className={
                            message.isEvent
                                ? 'qd-messaging_event'
                                : ownUserId === message.from
                                  ? 'self'
                                  : ''
                        }
                        key={message.id}
                    >
                        {message.sender != null && ownUserId !== message.from ? (
                            <strong>{displayUserName(message.sender)}: </strong>
                        ) : null}
                        {message.text}{' '}
                        <small className="qd-messaging_time">{message.created_at}</small>
                    </div>
                ))}
            </div>
        </div>
    );
}
