import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiTeam, IApiTeamInvite } from '../api/IApiTeam';
import { showTeam } from '../redux/actions/ui.actions';
import { teamSelector, userSelector } from '../redux/selectors/entities.selectors';
import {
    answerTeamInviteLoadingSelector,
    receivedTeamInvitesSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { acceptTeamInvites, declineTeamInvites } from '../redux/thunks';
import { quoteUserName } from '../utils/userName';

import { Button } from './Button';
import { ConfirmDialog } from './modals/ConfirmDialog';
import TeamCrest from './TeamCrest';
import './TeamInvites.css';

interface ISwitchDialogProps {
    team: IApiTeam;
    newTeamName: string;
    isCaptain: boolean;
    onSwitch: () => void;
    onClose: () => void;
}

/** Asks before the user leaves their team for another one. */
function SwitchDialog({
    team,
    newTeamName,
    isCaptain,
    onSwitch,
    onClose,
}: ISwitchDialogProps): React.ReactElement<ISwitchDialogProps> {
    const dispatch = useThunkDispatch();

    if (isCaptain && team.members.length > 1) {
        return (
            <ConfirmDialog
                title={`Du bist Kapitän von „${team.name}“`}
                text="Übergib die Rolle erst an ein anderes Mitglied, dann kannst du das Team wechseln."
                confirm="Zum Team"
                onConfirm={() => dispatch(showTeam())}
                onClose={onClose}
            />
        );
    }
    return (
        <ConfirmDialog
            title={`Zu „${newTeamName}“ wechseln?`}
            text={
                team.members.length > 1
                    ? `Du verlässt dafür „${team.name}“.`
                    : `Du bist allein in „${team.name}“. Das Team wird dabei gelöscht.`
            }
            confirm="Wechseln"
            dangerous
            onConfirm={onSwitch}
            onClose={onClose}
        />
    );
}

/** The teams the user is invited to. */
export function TeamInvites(): React.ReactElement | null {
    const invitesByTeam = useSelector(receivedTeamInvitesSelector);
    const team = useSelector(teamSelector);
    const user = useSelector(userSelector);
    const isAnswering = useSelector(answerTeamInviteLoadingSelector);

    const dispatch = useThunkDispatch();

    const [switchTo, setSwitchTo] = React.useState<IApiTeamInvite[] | null>(null);

    if (invitesByTeam.length === 0) {
        return null;
    }

    return (
        <div className="qd-team-invites">
            <div className="qd-team-invites_title">Team-Einladungen</div>
            {invitesByTeam.map(invites => {
                const [invite] = invites;
                const inviters = invites.flatMap(i =>
                    i.inviter_name == null ? [] : [quoteUserName(i.inviter_name)],
                );
                return (
                    <div className="qd-team-invites_entry" key={invite.team_id}>
                        <div className="qd-team-invites_team">
                            <TeamCrest crest={invite.crest} />
                            {invite.team_name}
                            <div className="qd-team-invites_info">
                                {inviters.length > 0 ? `von ${inviters.join(', ')}, ` : ''}
                                {invite.member_count}/{invite.max_members} Mitglieder
                            </div>
                        </div>
                        <Button
                            onClick={() =>
                                team ? setSwitchTo(invites) : dispatch(acceptTeamInvites(invites))
                            }
                            disabled={isAnswering}
                            showLoadingIndicator={isAnswering}
                        >
                            Annehmen
                        </Button>
                        <Button
                            onClick={() => dispatch(declineTeamInvites(invites))}
                            disabled={isAnswering}
                        >
                            Ablehnen
                        </Button>
                    </div>
                );
            })}
            {switchTo == null || team == null ? null : (
                <SwitchDialog
                    team={team}
                    newTeamName={switchTo[0].team_name}
                    isCaptain={team.captain_id === user?.user_id}
                    onSwitch={() => dispatch(acceptTeamInvites(switchTo))}
                    onClose={() => setSwitchTo(null)}
                />
            )}
        </div>
    );
}
