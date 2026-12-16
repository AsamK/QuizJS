import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiTeam, IApiTeamMember, IApiTeamRequest } from '../api/IApiTeam';
import { selectFriend, showTeam, showTeamEditor } from '../redux/actions/ui.actions';
import { teamSelector, userSelector } from '../redux/selectors/entities.selectors';
import {
    changeTeamLoadingSelector,
    finishedUserSearchSelector,
    sendTeamMessageLoadingSelector,
    teamChatItemsSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import {
    answerTeamRequest,
    leaveTeam,
    loadTeamScreen,
    searchUser,
    sendTeamMessage,
} from '../redux/thunks';
import { teamMottoText } from '../utils/teamMottos';
import { debounce } from '../utils/utils';

import Avatar from './Avatar';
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
    member: IApiTeamMember;
    /** Shown next to the name; `null` for an ordinary member. */
    role: string | null;
    /** Not given for the own user, who has no such page. */
    onSelect?: () => void;
}

function Member({ member, role, onSelect }: IMemberProps): React.ReactElement<IMemberProps> {
    const { user } = member;
    const buttonProps = onSelect && {
        role: 'button',
        tabIndex: 0,
        onClick: onSelect,
        onKeyDown: activateOnKey(onSelect),
    };
    return (
        <div className="qd-team_member" {...buttonProps}>
            <span className="qd-team_member-name">
                <Avatar avatarCode={user.avatar_code} avatarParts={user.avatar_parts} />
                {user.name}
                {role == null ? null : <span className="qd-team_member-role">{role}</span>}
            </span>
            <span className="qd-team_member-active" title="Zuletzt aktiv">
                <Time timestamp={member.last_active_at} showSeconds={false} showDays={true} />
            </span>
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

/** The members, and a search that also finds another user by their exact name to invite. */
function Members({ team, ownUserId }: IMembersProps): React.ReactElement<IMembersProps> {
    const userSearch = useSelector(finishedUserSearchSelector);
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

    const members = team.members
        .filter(({ user }) => user.name.toLowerCase().includes(name.toLowerCase()))
        .sort((a, b) => b.last_active_at - a.last_active_at);
    // Not the result for what was in the field before.
    const isSearched = name !== '' && userSearch?.name === name;
    const foundUser = isSearched ? userSearch.user : null;
    const isMember = team.members.some(({ user }) => user.user_id === foundUser?.user_id);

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
            {foundUser && !isMember ? (
                <div className="qd-team_user">
                    <span className="qd-team_user-name">
                        <Avatar
                            avatarCode={foundUser.avatar_code}
                            avatarParts={foundUser.avatar_parts}
                        />
                        {foundUser.name}
                    </span>
                    <TeamActionButton userId={foundUser.user_id} name={foundUser.name} />
                </div>
            ) : null}
            <div className="qd-team_members">
                {members.map(member => (
                    <Member
                        key={member.user.user_id}
                        member={member}
                        role={memberRole(team, member.user.user_id)}
                        onSelect={
                            member.user.user_id === ownUserId
                                ? undefined
                                : () => dispatch(selectFriend(member.user))
                        }
                    />
                ))}
            </div>
            {isSearched && !foundUser && members.length === 0 ? <p>Niemanden gefunden.</p> : null}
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
                {user.name}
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
            <Modal>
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
                <Button onClick={onBack}>Zurück</Button>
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
            <Button onClick={onBack}>Zurück</Button>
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
