import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiTeamMember } from '../api/IApiTeam';
import { selectFriend, showTeam } from '../redux/actions/ui.actions';
import { teamSelector, userSelector } from '../redux/selectors/entities.selectors';
import {
    sendTeamMessageLoadingSelector,
    teamChatItemsSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { loadTeamScreen, sendTeamMessage } from '../redux/thunks';
import { teamMottoText } from '../utils/teamMottos';

import Avatar from './Avatar';
import { Button } from './Button';
import { Messaging } from './Messaging';
import './Team.css';
import TeamCrest from './TeamCrest';
import { Time } from './Time';
import { activateOnKey, useRefresh } from './utils';

interface IMemberProps {
    member: IApiTeamMember;
    isCaptain: boolean;
    /** Not given for the own user, who has no such page. */
    onSelect?: () => void;
}

function Member({ member, isCaptain, onSelect }: IMemberProps): React.ReactElement<IMemberProps> {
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
                {isCaptain ? <span className="qd-team_member-role">Kapitän</span> : null}
            </span>
            <span className="qd-team_member-active" title="Zuletzt aktiv">
                <Time timestamp={member.last_active_at} showSeconds={false} showDays={true} />
            </span>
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
            <h3>
                Mitglieder ({members.length}/{team.max_members}):
            </h3>
            <div className="qd-team_members">
                {members.map(member => (
                    <Member
                        key={member.user.user_id}
                        member={member}
                        isCaptain={member.user.user_id === team.captain_id}
                        onSelect={
                            member.user.user_id === ownUser?.user_id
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
                        ownUserId={ownUser?.user_id ?? ''}
                        sendMessage={message => dispatch(sendTeamMessage(message))}
                        isSending={isSending}
                    />
                </>
            )}
        </div>
    );
}

export default Team;
