import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiTeam, IApiTeamRequest } from '../api/IApiTeam';
import type { IApiUser } from '../api/IApiUser';
import { selectFriend, showTeam, showTeamEditor } from '../redux/actions/ui.actions';
import type { IAppStore } from '../redux/interfaces/IAppStore';
import { teamSelector, userSelector } from '../redux/selectors/entities.selectors';
import {
    changeTeamLoadingSelector,
    finishedUserSearchSelector,
    sendTeamMessageLoadingSelector,
    teamChatItemsSelector,
    teamInviteesSelector,
    withdrawTeamInviteLoadingSelector,
    type ITeamInvitee,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import {
    answerTeamRequest,
    leaveTeam,
    loadTeamScreen,
    searchUser,
    sendTeamMessage,
    withdrawTeamInvite,
} from '../redux/thunks';
import { teamMottoText } from '../utils/teamMottos';
import { displayUserName } from '../utils/userName';
import { debounce } from '../utils/utils';

import Avatar from './Avatar';
import { BackButton } from './BackButton';
import { Button } from './Button';
import { Messaging } from './Messaging';
import { ConfirmDialog } from './modals/ConfirmDialog';
import { Modal } from './modals/Modal';
import { ModalDialog } from './modals/ModalDialog';
import { ModalDialogOptions } from './modals/ModalDialogOptions';
import './Team.css';
import { TeamActionButton } from './TeamActionButton';
import TeamCrest from './TeamCrest';
import { Time } from './Time';
import { activateOnKey, useRefresh } from './utils';

interface IMemberProps {
    user: IApiUser;
    /** Shown next to the name; `null` for an ordinary member. */
    label: string | null;
    /** In ms since the epoch; not given for somebody who is only invited. */
    lastActiveAt?: number;
    /** Not given for the own user, who has no such page. */
    onSelect?: () => void;
}

function Member({
    user,
    label,
    lastActiveAt,
    onSelect,
}: IMemberProps): React.ReactElement<IMemberProps> {
    const buttonProps = onSelect && {
        role: 'button',
        tabIndex: 0,
        onClick: onSelect,
        onKeyDown: activateOnKey(onSelect),
    };
    return (
        <div
            className={`qd-team_member${lastActiveAt == null ? ' qd-team_member-invited' : ''}`}
            {...buttonProps}
        >
            <span className="qd-team_member-name">
                <Avatar avatarCode={user.avatar_code} avatarParts={user.avatar_parts} />
                {displayUserName(user.name)}
                {label == null ? null : <span className="qd-team_member-label">{label}</span>}
            </span>
            {lastActiveAt == null ? null : (
                <span className="qd-team_member-active" title="Zuletzt aktiv">
                    <Time timestamp={lastActiveAt} showSeconds={false} showDays={true} />
                </span>
            )}
        </div>
    );
}

interface IInviteeProps {
    invitee: ITeamInvitee;
}

/** A user with an open invite, and a button to withdraw it if the own user may do that. */
function Invitee({ invitee }: IInviteeProps): React.ReactElement<IInviteeProps> {
    const { user, withdrawableInviterIds } = invitee;
    const isWithdrawing = useSelector((state: IAppStore) =>
        withdrawTeamInviteLoadingSelector(state, user.user_id),
    );
    const dispatch = useThunkDispatch();
    return (
        <div className="qd-team_invitee">
            <Member user={user} label="Eingeladen" onSelect={() => dispatch(selectFriend(user))} />
            {withdrawableInviterIds.length > 0 ? (
                <Button
                    onClick={() =>
                        dispatch(withdrawTeamInvite(user.user_id, withdrawableInviterIds))
                    }
                    disabled={isWithdrawing}
                    showLoadingIndicator={isWithdrawing}
                >
                    Zurückziehen
                </Button>
            ) : null}
        </div>
    );
}

function memberRole(team: IApiTeam, userId: string): string | null {
    if (userId === team.captain_id) {
        return 'Kapitän';
    }
    return team.moderator_ids.includes(userId) ? 'Moderator' : null;
}

interface IMembersProps {
    team: IApiTeam;
    ownUserId: string;
}

/**
 * The members, then who is invited, and a search that also finds another user by their
 * exact name to invite.
 */
function Members({ team, ownUserId }: IMembersProps): React.ReactElement<IMembersProps> {
    const userSearch = useSelector(finishedUserSearchSelector);
    const allInvitees = useSelector(teamInviteesSelector);
    const dispatch = useThunkDispatch();

    const [text, setText] = React.useState('');
    const name = text.trim();

    const searchUserDebounced = React.useMemo(
        () =>
            debounce((searchedName: string) => {
                if (searchedName) {
                    dispatch(searchUser(searchedName));
                }
            }, 300),
        [dispatch],
    );

    const matchesName = (user: IApiUser) => user.name.toLowerCase().includes(name.toLowerCase());
    const members = team.members
        .filter(({ user }) => matchesName(user))
        .sort((a, b) => b.last_active_at - a.last_active_at);
    const invitees = allInvitees.filter(({ user }) => matchesName(user));
    // Not the result for what was in the field before.
    const isSearched = name !== '' && userSearch?.name === name;
    const foundUser = isSearched ? userSearch.user : null;
    const isListed = [...team.members, ...invitees].some(
        ({ user }) => user.user_id === foundUser?.user_id,
    );

    return (
        <>
            <h3>
                Mitglieder ({team.members.length}/{team.max_members}):
            </h3>
            <input
                className="qd-team_search"
                type="search"
                placeholder="Mitglied oder Spieler suchen"
                aria-label="Mitglied oder Spieler suchen"
                value={text}
                onChange={e => {
                    setText(e.target.value);
                    searchUserDebounced(e.target.value.trim());
                }}
            />
            {foundUser && !isListed ? (
                <div className="qd-team_user">
                    <span className="qd-team_user-name">
                        <Avatar
                            avatarCode={foundUser.avatar_code}
                            avatarParts={foundUser.avatar_parts}
                        />
                        {displayUserName(foundUser.name)}
                    </span>
                    <TeamActionButton userId={foundUser.user_id} name={foundUser.name} />
                </div>
            ) : null}
            <div className="qd-team_members">
                {members.map(member => (
                    <Member
                        key={member.user.user_id}
                        user={member.user}
                        label={memberRole(team, member.user.user_id)}
                        lastActiveAt={member.last_active_at}
                        onSelect={
                            member.user.user_id === ownUserId
                                ? undefined
                                : () => dispatch(selectFriend(member.user))
                        }
                    />
                ))}
                {invitees.map(invitee => (
                    <Invitee key={invitee.user.user_id} invitee={invitee} />
                ))}
            </div>
            {isSearched && !foundUser && members.length + invitees.length === 0 ? (
                <p>Niemanden gefunden.</p>
            ) : null}
        </>
    );
}

interface IRequestProps {
    request: IApiTeamRequest;
}

/** A user who asks to join. */
function Request({ request }: IRequestProps): React.ReactElement<IRequestProps> {
    const { user } = request;
    const isChanging = useSelector(changeTeamLoadingSelector);
    const dispatch = useThunkDispatch();
    return (
        <div className="qd-team_user">
            <span className="qd-team_user-name">
                <Avatar avatarCode={user.avatar_code} avatarParts={user.avatar_parts} />
                {displayUserName(user.name)}
            </span>
            <Button
                onClick={() => dispatch(answerTeamRequest(request, true))}
                disabled={isChanging}
                showLoadingIndicator={isChanging}
            >
                Annehmen
            </Button>
            <Button
                onClick={() => dispatch(answerTeamRequest(request, false))}
                disabled={isChanging}
            >
                Ablehnen
            </Button>
        </div>
    );
}

interface ILeaveButtonProps {
    team: IApiTeam;
    isCaptain: boolean;
}

function LeaveButton({
    team,
    isCaptain,
}: ILeaveButtonProps): React.ReactElement<ILeaveButtonProps> {
    const isChanging = useSelector(changeTeamLoadingSelector);
    const dispatch = useThunkDispatch();
    const [isOpen, setIsOpen] = React.useState(false);
    const onClose = () => setIsOpen(false);
    const isAlone = team.members.length === 1;

    const dialog =
        isCaptain && !isAlone ? (
            <Modal onClose={onClose}>
                <ModalDialog>
                    <ModalDialogOptions
                        title="Du bist der Kapitän"
                        text="Übergib die Rolle erst an ein anderes Mitglied: Tippe oben auf das Mitglied und dann auf „Zum Kapitän machen“."
                        options={['OK']}
                        onOptionClick={onClose}
                    />
                </ModalDialog>
            </Modal>
        ) : (
            <ConfirmDialog
                title={`„${team.name}“ verlassen?`}
                text={
                    isAlone
                        ? 'Du bist das einzige Mitglied. Das Team wird dabei gelöscht.'
                        : 'Du kannst danach auch den Team-Chat nicht mehr lesen.'
                }
                confirm={isAlone ? 'Team löschen' : 'Team verlassen'}
                dangerous
                onConfirm={() => dispatch(leaveTeam())}
                onClose={onClose}
            />
        );
    return (
        <div className="qd-team_leave">
            <Button
                onClick={() => setIsOpen(true)}
                disabled={isChanging}
                showLoadingIndicator={isChanging}
            >
                Team verlassen
            </Button>
            {isOpen ? dialog : null}
        </div>
    );
}

/** The own team: its members and its chat. */
function Team(): React.ReactElement {
    const team = useSelector(teamSelector);
    const ownUser = useSelector(userSelector);
    const chatItems = useSelector(teamChatItemsSelector);
    const isSending = useSelector(sendTeamMessageLoadingSelector);

    const dispatch = useThunkDispatch();

    useRefresh(() => {
        dispatch(loadTeamScreen());
    }, []);
    const onBack = React.useCallback(() => dispatch(showTeam(false)), [dispatch]);

    if (!team) {
        return (
            <div className="qd-team">
                <BackButton onClick={onBack} />
                <p>Du bist in keinem Team.</p>
            </div>
        );
    }

    const ownUserId = ownUser?.user_id ?? '';
    const isCaptain = team.captain_id === ownUserId;
    const canAnswerRequests = isCaptain || team.moderator_ids.includes(ownUserId);
    const motto = teamMottoText(team.motto);

    return (
        <div className="qd-team">
            <BackButton onClick={onBack} />
            <h2>
                <TeamCrest crest={team.crest} />
                {team.name}
            </h2>
            {motto == null ? null : <div className="qd-team_motto">„{motto}“</div>}
            {isCaptain ? (
                <div className="qd-team_edit">
                    <Button onClick={() => dispatch(showTeamEditor())}>Bearbeiten</Button>
                </div>
            ) : null}
            {canAnswerRequests && team.requests.length > 0 ? (
                <>
                    <h3>Beitrittsanfragen:</h3>
                    {team.requests.map(request => (
                        <Request key={request.user.user_id} request={request} />
                    ))}
                </>
            ) : null}
            <Members team={team} ownUserId={ownUserId} />
            {team.chat_thread_id == null ? null : (
                <>
                    <h3>Team-Chat:</h3>
                    <Messaging
                        messages={chatItems}
                        ownUserId={ownUserId}
                        sendMessage={message => dispatch(sendTeamMessage(message))}
                        isSending={isSending}
                    />
                </>
            )}
            <LeaveButton team={team} isCaptain={isCaptain} />
        </div>
    );
}

export default Team;
