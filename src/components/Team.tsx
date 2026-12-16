import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiTeam, IApiTeamMember, IApiTeamRequest } from '../api/IApiTeam';
import { selectFriend, showTeam, showTeamEditor } from '../redux/actions/ui.actions';
import { teamSelector, userSelector } from '../redux/selectors/entities.selectors';
import {
    changeTeamLoadingSelector,
    sendTeamMessageLoadingSelector,
    teamChatItemsSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { answerTeamRequest, leaveTeam, loadTeamScreen, sendTeamMessage } from '../redux/thunks';
import { teamMottoText } from '../utils/teamMottos';

import Avatar from './Avatar';
import { Button } from './Button';
import { Messaging } from './Messaging';
import { ConfirmDialog } from './modals/ConfirmDialog';
import { Modal } from './modals/Modal';
import { ModalDialog } from './modals/ModalDialog';
import { ModalDialogOptions } from './modals/ModalDialogOptions';
import './Team.css';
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

interface IRequestProps {
    request: IApiTeamRequest;
}

/** A user who asks to join. */
function Request({ request }: IRequestProps): React.ReactElement<IRequestProps> {
    const { user } = request;
    const isChanging = useSelector(changeTeamLoadingSelector);
    const dispatch = useThunkDispatch();
    return (
        <div className="qd-team_request">
            <span className="qd-team_request-name">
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
    const members = [...team.members].sort((a, b) => b.last_active_at - a.last_active_at);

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
            <h3>
                Mitglieder ({members.length}/{team.max_members}):
            </h3>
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
