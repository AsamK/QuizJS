import React from 'react';
import { useSelector } from 'react-redux';

import { showCreateNewGame } from '../redux/actions/ui.actions';
import { foundUserSelector, friendsSelector } from '../redux/selectors/entities.selectors';
import { useThunkDispatch } from '../redux/store';
import { createGame, createRandomGame, loadFriends, searchUser } from '../redux/thunks';
import { debounce } from '../utils/utils';

import Avatar from './Avatar';
import { Button } from './Button';
import './NewGame.css';
import { activateOnKey, useRefresh } from './utils';

function NewGame(): React.ReactElement {
    const foundUser = useSelector(foundUserSelector);
    const friends = useSelector(friendsSelector);

    const dispatch = useThunkDispatch();

    useRefresh(() => {
        dispatch(loadFriends());
    }, []);

    const onBack = React.useCallback(() => dispatch(showCreateNewGame(false)), [dispatch]);
    const onCreateGame = React.useCallback(
        (userId: string) => dispatch(createGame(userId)),
        [dispatch],
    );
    const onRandomGame = React.useCallback(() => dispatch(createRandomGame('human')), [dispatch]);
    const onSearchUser = React.useCallback(
        (name: string) => dispatch(searchUser(name)),
        [dispatch],
    );

    const onSearchUserDebounced = React.useMemo(
        () => debounce((name: string) => onSearchUser(name), 200),
        [onSearchUser],
    );

    const onSearchUserCallback = React.useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => onSearchUserDebounced(e.target.value),
        [onSearchUserDebounced],
    );

    const friendElements = React.useMemo(
        () =>
            friends.map(friend => (
                <div
                    key={friend.user_id}
                    className="qd-new-game_friend"
                    role="button"
                    tabIndex={0}
                    onClick={() => onCreateGame(friend.user_id)}
                    onKeyDown={activateOnKey(() => onCreateGame(friend.user_id))}
                >
                    <Avatar avatarCode={friend.avatar_code} avatarParts={friend.avatar_parts} />{' '}
                    {friend.name}
                    <span className="qd-new-game_friend-email">{friend.email}</span>
                </div>
            )),
        [friends, onCreateGame],
    );

    return (
        <div className="qd-new-game">
            <Button className="qd-new-game_back" onClick={onBack}>
                Zurück
            </Button>
            <Button onClick={onRandomGame}>Beliebiger Spieler</Button>
            <div className="qd-new-game_search-user">
                <label>
                    Benutzer suchen:
                    <input onChange={onSearchUserCallback} />
                </label>
                {foundUser ? (
                    <div
                        key={foundUser.user_id}
                        className="qd-new-game_user"
                        role="button"
                        tabIndex={0}
                        onClick={() => onCreateGame(foundUser.user_id)}
                        onKeyDown={activateOnKey(() => onCreateGame(foundUser.user_id))}
                    >
                        <Avatar
                            avatarCode={foundUser.avatar_code}
                            avatarParts={foundUser.avatar_parts}
                        />{' '}
                        {foundUser.name}
                    </div>
                ) : null}
            </div>
            <div className="qd-new-game_heading">Freunde</div>
            <div className="qd-new-game_friends">{friendElements}</div>
        </div>
    );
}

export default NewGame;
