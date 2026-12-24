import React from 'react';
import { useSelector } from 'react-redux';

import { showCreateNewGame } from '../redux/actions/ui.actions';
import { foundUserSelector, friendsSelector } from '../redux/selectors/entities.selectors';
import { gameCreationSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { createGame, createRandomGame, loadFriends, searchUser } from '../redux/thunks';
import { debounce } from '../utils/utils';
import { displayUserName } from '../utils/userName';

import Avatar from './Avatar';
import { BackButton } from './BackButton';
import { Button } from './Button';
import './NewGame.css';
import { activateOnKey, useRefresh } from './utils';

function NewGame(): React.ReactElement {
    const foundUser = useSelector(foundUserSelector);
    const friends = useSelector(friendsSelector);
    const gameCreation = useSelector(gameCreationSelector);
    const isCreating = gameCreation != null;
    const invitedUserId = gameCreation?.opponent === 'user' ? gameCreation.userId : null;

    const dispatch = useThunkDispatch();

    useRefresh(() => {
        dispatch(loadFriends());
    }, []);

    const onBack = React.useCallback(() => dispatch(showCreateNewGame(false)), [dispatch]);
    const onCreateGame = React.useCallback(
        (userId: string) => {
            if (!isCreating) {
                dispatch(createGame(userId));
            }
        },
        [dispatch, isCreating],
    );
    const onRandomGame = React.useCallback(() => dispatch(createRandomGame('human')), [dispatch]);
    const onBotGame = React.useCallback(() => dispatch(createRandomGame('bot')), [dispatch]);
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
                    className={
                        'qd-new-game_friend' +
                        (invitedUserId === friend.user_id ? ' qd-new-game_entry-loading' : '')
                    }
                    role="button"
                    tabIndex={isCreating ? -1 : 0}
                    aria-disabled={isCreating}
                    onClick={() => onCreateGame(friend.user_id)}
                    onKeyDown={activateOnKey(() => onCreateGame(friend.user_id))}
                >
                    <Avatar avatarCode={friend.avatar_code} avatarParts={friend.avatar_parts} />{' '}
                    {displayUserName(friend.name)}
                    <span className="qd-new-game_friend-email">{friend.email}</span>
                </div>
            )),
        [friends, onCreateGame, invitedUserId, isCreating],
    );

    return (
        <div className="qd-new-game">
            <BackButton className="qd-new-game_back" onClick={onBack} disabled={isCreating} />
            <Button
                className="qd-new-game_random"
                onClick={onRandomGame}
                showLoadingIndicator={gameCreation?.opponent === 'human'}
                disabled={isCreating}
            >
                Beliebiger Spieler
            </Button>
            <Button
                onClick={onBotGame}
                showLoadingIndicator={gameCreation?.opponent === 'bot'}
                disabled={isCreating}
            >
                Bot
            </Button>
            <div className="qd-new-game_search-user">
                <label>
                    Benutzer suchen:
                    <input onChange={onSearchUserCallback} />
                </label>
                {foundUser ? (
                    <div
                        key={foundUser.user_id}
                        className={
                            'qd-new-game_user' +
                            (invitedUserId === foundUser.user_id
                                ? ' qd-new-game_entry-loading'
                                : '')
                        }
                        role="button"
                        tabIndex={isCreating ? -1 : 0}
                        aria-disabled={isCreating}
                        onClick={() => onCreateGame(foundUser.user_id)}
                        onKeyDown={activateOnKey(() => onCreateGame(foundUser.user_id))}
                    >
                        <Avatar
                            avatarCode={foundUser.avatar_code}
                            avatarParts={foundUser.avatar_parts}
                        />{' '}
                        {displayUserName(foundUser.name)}
                    </div>
                ) : null}
            </div>
            <div className="qd-new-game_heading">Freunde</div>
            <div className="qd-new-game_friends">{friendElements}</div>
        </div>
    );
}

export default NewGame;
