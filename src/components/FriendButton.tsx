import React from 'react';
import { useSelector } from 'react-redux';

import type { IAppStore } from '../redux/interfaces/IAppStore';
import {
    addFriendLoadingSelector,
    isFriendSelector,
    removeFriendLoadingSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { addFriend, removeFriend } from '../redux/thunks';

import { Button } from './Button';

interface IFriendButtonProps {
    userId: string;
    name: string;
}

/** Adds a user to the friends, or removes them if they are one. */
export function FriendButton({
    userId,
    name,
}: IFriendButtonProps): React.ReactElement<IFriendButtonProps> {
    const isFriend = useSelector((state: IAppStore) => isFriendSelector(state, userId));
    const isAdding = useSelector((state: IAppStore) => addFriendLoadingSelector(state, userId));
    const isRemoving = useSelector((state: IAppStore) =>
        removeFriendLoadingSelector(state, userId),
    );

    const dispatch = useThunkDispatch();

    return isFriend ? (
        <Button
            onClick={() => dispatch(removeFriend(userId))}
            disabled={isRemoving}
            showLoadingIndicator={isRemoving}
        >
            -Freund
        </Button>
    ) : (
        <Button
            onClick={() => dispatch(addFriend(userId, name))}
            disabled={isAdding}
            showLoadingIndicator={isAdding}
        >
            +Freund
        </Button>
    );
}
