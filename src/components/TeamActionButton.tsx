import React from 'react';
import { useSelector } from 'react-redux';

import type { IAppStore } from '../redux/interfaces/IAppStore';
import { teamSelector, userSelector } from '../redux/selectors/entities.selectors';
import {
    changeTeamLoadingSelector,
    inviteToTeamLoadingSelector,
    isInvitedToTeamSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { handOverTeam, inviteToTeam, removeTeamMember, setTeamModerator } from '../redux/thunks';
import { quoteUserName } from '../utils/userName';

import { Button } from './Button';
import { ConfirmDialog } from './modals/ConfirmDialog';

interface ITeamActionButtonProps {
    userId: string;
    name: string;
}

/**
 * What the user can do with another one in their team: invite them, or change the role of
 * a member or remove them. Nothing if none of it is possible.
 */
export function TeamActionButton({
    userId,
    name,
}: ITeamActionButtonProps): React.ReactElement<ITeamActionButtonProps> | null {
    const team = useSelector(teamSelector);
    const ownUser = useSelector(userSelector);
    const isInvited = useSelector((state: IAppStore) => isInvitedToTeamSelector(state, userId));
    const isInviting = useSelector((state: IAppStore) =>
        inviteToTeamLoadingSelector(state, userId),
    );
    const isChanging = useSelector(changeTeamLoadingSelector);

    const dispatch = useThunkDispatch();

    const [confirming, setConfirming] = React.useState<'handOver' | 'remove' | null>(null);

    // Bots have negative ids.
    if (!team || Number(userId) <= 0) {
        return null;
    }
    if (!team.members.some(member => member.user.user_id === userId)) {
        if (!isInvited && team.members.length >= team.max_members) {
            return null;
        }
        return (
            <Button
                onClick={() => dispatch(inviteToTeam(userId))}
                disabled={isInvited || isInviting}
                showLoadingIndicator={isInviting}
            >
                {isInvited ? 'Ins Team eingeladen' : 'Ins Team einladen'}
            </Button>
        );
    }
    const ownUserId = ownUser?.user_id ?? '';
    const isCaptain = team.captain_id === ownUserId;
    const isModerator = team.moderator_ids.includes(userId);
    const canRemove =
        isCaptain ||
        (team.moderator_ids.includes(ownUserId) && userId !== team.captain_id && !isModerator);
    if (!canRemove) {
        return null;
    }
    const shownName = quoteUserName(name);
    const onClose = () => setConfirming(null);
    return (
        <>
            {isCaptain ? (
                <>
                    <Button
                        onClick={() => dispatch(setTeamModerator(userId, !isModerator))}
                        disabled={isChanging}
                        showLoadingIndicator={isChanging}
                    >
                        {isModerator ? 'Moderatorrolle entziehen' : 'Zum Moderator machen'}
                    </Button>
                    <Button
                        onClick={() => setConfirming('handOver')}
                        disabled={isChanging}
                        showLoadingIndicator={isChanging}
                    >
                        Zum Kapitän machen
                    </Button>
                </>
            ) : null}
            <Button
                onClick={() => setConfirming('remove')}
                disabled={isChanging}
                showLoadingIndicator={isChanging}
            >
                Aus dem Team entfernen
            </Button>
            {confirming === 'handOver' ? (
                <ConfirmDialog
                    title={`${shownName} zum Kapitän von „${team.name}“ machen?`}
                    text="Du bist danach ein normales Mitglied und kannst das nicht selbst rückgängig machen."
                    confirm="Zum Kapitän machen"
                    dangerous
                    onConfirm={() => dispatch(handOverTeam(userId))}
                    onClose={onClose}
                />
            ) : null}
            {confirming === 'remove' ? (
                <ConfirmDialog
                    title={`${shownName} aus „${team.name}“ entfernen?`}
                    text="Der Team-Chat ist danach auch nicht mehr lesbar. Für eine Rückkehr ist eine neue Einladung nötig."
                    confirm="Entfernen"
                    dangerous
                    onConfirm={() => dispatch(removeTeamMember(userId))}
                    onClose={onClose}
                />
            ) : null}
        </>
    );
}
