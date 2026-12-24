import React from 'react';
import { useSelector } from 'react-redux';

import { selectFriend } from '../redux/actions/ui.actions';
import { friendStatsSelector } from '../redux/selectors/entities.selectors';
import { gameCreationSelector, selectedFriendSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { createGame, loadFriendScreen } from '../redux/thunks';
import { displayUserName } from '../utils/userName';

import Avatar from './Avatar';
import { BackButton } from './BackButton';
import { Button } from './Button';
import { Chat } from './Chat';
import { FriendButton } from './FriendButton';
import './Friend.css';
import { TeamActionButton } from './TeamActionButton';
import { useRefresh } from './utils';

function Friend(): React.ReactElement | null {
    const friend = useSelector(selectedFriendSelector);
    const friendStats = useSelector(friendStatsSelector);
    const isCreatingGame = useSelector(gameCreationSelector) != null;

    const dispatch = useThunkDispatch();

    useRefresh(() => {
        dispatch(loadFriendScreen());
    }, []);
    const onBack = React.useCallback(() => dispatch(selectFriend(null)), [dispatch]);

    if (!friend) {
        return null;
    }

    const stats = friendStats?.game_stats.find(s => s.user_id === friend.user_id);

    return (
        <div className="qd-friend">
            <BackButton onClick={onBack} />
            <h2>
                <Avatar avatarCode={friend.avatar_code} avatarParts={friend.avatar_parts} />
                {displayUserName(friend.name)}
            </h2>
            <div className="qd-friend_info">
                <div>Benutzer ID: {friend.user_id}</div>
                {friend.email ? <div>Email: {friend.email}</div> : null}
                {friend.rating == null ? null : <div>Punkte: {friend.rating}</div>}
                {stats == null ? null : (
                    <div>
                        Deine Bilanz: {stats.n_games_won} Siege, {stats.n_games_tied} Unentschieden,{' '}
                        {stats.n_games_lost} Niederlagen
                    </div>
                )}
            </div>
            <div className="qd-friend_actions">
                <Button
                    onClick={() => dispatch(createGame(friend.user_id))}
                    showLoadingIndicator={isCreatingGame}
                    disabled={isCreatingGame}
                >
                    Neues Spiel starten
                </Button>
                <FriendButton userId={friend.user_id} name={friend.name} />
                <TeamActionButton userId={friend.user_id} name={friend.name} />
            </div>
            <Chat userId={friend.user_id} />
        </div>
    );
}

export default Friend;
