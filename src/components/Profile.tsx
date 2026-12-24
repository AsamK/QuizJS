import React from 'react';
import { useSelector } from 'react-redux';

import {
    selectFriend,
    showAvatarEditor,
    showProfile,
    showTeam,
    showTeamEditor,
    showTeamSearch,
} from '../redux/actions/ui.actions';
import { friendsSelector, teamSelector, userSelector } from '../redux/selectors/entities.selectors';
import { useThunkDispatch } from '../redux/store';
import { loadProfileScreen, updateUser } from '../redux/thunks';
import { displayUserName } from '../utils/userName';

import Avatar from './Avatar';
import { BackButton } from './BackButton';
import { Button } from './Button';
import { FriendStatistics } from './FriendStatistics';
import './Profile.css';
import TeamCrest from './TeamCrest';
import { TeamRequest } from './TeamRequest';
import { UserStatistics } from './UserStatistics';
import { useNotificationsEnabled, useNotificationsSupported } from './useGameNotifications';
import { activateOnKey, useRefresh } from './utils';
import { STORAGE_KEY_COOKIE } from '../consts';
import { setNotificationsEnabled } from '../notifications';
import { unregisterPush } from '../push/pushClient';
import { clearUserData } from '../userData';

const LOGOUT_UNREGISTER_TIMEOUT_MS = 5000;

function Profile(): React.ReactElement | null {
    const friends = useSelector(friendsSelector);
    const user = useSelector(userSelector);
    const team = useSelector(teamSelector);

    const dispatch = useThunkDispatch();

    useRefresh(() => {
        dispatch(loadProfileScreen());
    }, []);
    const onBack = React.useCallback(() => dispatch(showProfile(false)), [dispatch]);

    const [name, setName] = React.useState<string | null>(null);
    const [email, setEmail] = React.useState<string | null>(null);
    const [password, setPassword] = React.useState<string | null>(null);
    const [password2, setPassword2] = React.useState<string | null>(null);
    const [updatePassword, setUpdatePassword] = React.useState(false);
    const notificationsEnabled = useNotificationsEnabled();
    const notificationsSupported = useNotificationsSupported();
    const [notificationsDenied, setNotificationsDenied] = React.useState(false);

    function closeForm() {
        setName(null);
        setEmail(null);
        setPassword(null);
        setPassword2(null);
        setUpdatePassword(false);
    }

    function handleNotificationsChange(enabled: boolean) {
        void setNotificationsEnabled(enabled).then(result =>
            setNotificationsDenied(enabled && !result),
        );
    }

    async function handleLogout() {
        // Before the session is dropped: unregistering needs it. Bounded, so a
        // stalled request can't keep the user logged in.
        await Promise.race([
            unregisterPush().catch(() => {
                /* logging out must not fail on this */
            }),
            new Promise(resolve => setTimeout(resolve, LOGOUT_UNREGISTER_TIMEOUT_MS)),
        ]);
        localStorage.removeItem(STORAGE_KEY_COOKIE);
        clearUserData();
        document.location.reload();
    }

    if (!user) {
        return <Button onClick={handleLogout}>Abmelden</Button>;
    }

    const friendElements = friends.map(friend => (
        <div
            key={friend.user_id}
            className="qd-profile_friend"
            role="button"
            tabIndex={0}
            onClick={() => dispatch(selectFriend(friend))}
            onKeyDown={activateOnKey(() => dispatch(selectFriend(friend)))}
        >
            <Avatar avatarCode={friend.avatar_code} avatarParts={friend.avatar_parts} />
            {displayUserName(friend.name)}
            <span className="qd-profile_friend-email">{friend.email}</span>
        </div>
    ));

    return (
        <div className="qd-profile">
            <BackButton onClick={onBack} />
            <h2>{displayUserName(user.name)}</h2>
            <div className="qd-profile_user-id">Benutzer ID: {user.user_id}</div>
            <div className="qd-profile_avatar">
                Avatar: <Avatar avatarCode={user.avatar_code} avatarParts={user.avatar_parts} />
                <Button onClick={() => dispatch(showAvatarEditor())}>Bearbeiten</Button>
            </div>
            <div className="qd-profile_team">
                Team:{' '}
                {team == null ? (
                    <>
                        keins{' '}
                        <Button onClick={() => dispatch(showTeamEditor())}>
                            Neues Team erstellen
                        </Button>{' '}
                        <Button onClick={() => dispatch(showTeamSearch())}>Team beitreten</Button>
                        <TeamRequest />
                    </>
                ) : (
                    <span
                        role="button"
                        tabIndex={0}
                        onClick={() => dispatch(showTeam())}
                        onKeyDown={activateOnKey(() => dispatch(showTeam()))}
                    >
                        <TeamCrest crest={team.crest} />
                        {team.name}
                    </span>
                )}
            </div>
            {updatePassword ? (
                <form
                    className="qd-profile_form"
                    onSubmit={e => {
                        e.preventDefault();
                        const changes = {
                            ...(name && name !== user.name ? { name } : {}),
                            ...(email && email !== user.email ? { email } : {}),
                            ...(password ? { password } : {}),
                        };
                        if (Object.keys(changes).length > 0) {
                            dispatch(updateUser(changes));
                        }
                        closeForm();
                    }}
                >
                    <label>
                        Name:
                        <input
                            type="text"
                            required={!!user.name}
                            autoComplete="username"
                            value={name == null ? user.name || '' : name || ''}
                            onChange={e => setName(e.target.value)}
                        />
                    </label>
                    <label>
                        Email:
                        <input
                            type="email"
                            required={!!user.email}
                            value={email == null ? user.email || '' : email || ''}
                            onChange={e => setEmail(e.target.value)}
                        />
                    </label>
                    <label>
                        Passwort:
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={password || ''}
                            onChange={e => setPassword(e.target.value)}
                        />
                    </label>
                    <label>
                        Passwort wiederholen:
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={password2 || ''}
                            onChange={e => setPassword2(e.target.value)}
                        />
                    </label>
                    <Button type="submit" disabled={(password ?? '') !== (password2 ?? '')}>
                        Ändern
                    </Button>
                    <Button type="reset" onClick={closeForm}>
                        Abbrechen
                    </Button>
                </form>
            ) : (
                <>
                    <div className="qd-profile_email">Email: {user.email}</div>
                    <div className="qd-profile_password">
                        Passwort: ***
                        <Button onClick={() => setUpdatePassword(true)}>Ändern</Button>
                    </div>
                    <Button onClick={handleLogout}>Abmelden</Button>
                </>
            )}
            <div className="qd-profile_notifications">
                <label>
                    <input
                        type="checkbox"
                        checked={notificationsEnabled}
                        disabled={!notificationsSupported}
                        onChange={e => handleNotificationsChange(e.target.checked)}
                    />
                    Benachrichtigungen, wenn ein Gegner gespielt oder dich herausgefordert hat
                </label>
                {notificationsDenied ? (
                    <div className="qd-profile_notifications-hint">
                        Benachrichtigungen sind im Browser blockiert.
                    </div>
                ) : null}
            </div>
            <h3>Freunde:</h3>
            <div className="qd-profile_friends">{friendElements}</div>
            <h3>Deine Statistiken:</h3>
            <UserStatistics />
            <h3>Statistiken gegen Freunde:</h3>
            <FriendStatistics />
        </div>
    );
}

export default Profile;
