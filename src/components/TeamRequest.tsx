import React from 'react';
import { useSelector } from 'react-redux';

import { teamRequestSelector } from '../redux/selectors/entities.selectors';
import { changeTeamLoadingSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { cancelTeamRequest } from '../redux/thunks';

import { Button } from './Button';
import TeamCrest from './TeamCrest';

/** The team the user asked to join, if any, while there is no answer yet. */
export function TeamRequest(): React.ReactElement | null {
    const request = useSelector(teamRequestSelector);
    const isChanging = useSelector(changeTeamLoadingSelector);
    const dispatch = useThunkDispatch();

    if (!request) {
        return null;
    }
    return (
        <p>
            Anfrage offen:
            <TeamCrest crest={request.crest} />
            {request.name}{' '}
            <Button onClick={() => dispatch(cancelTeamRequest())} disabled={isChanging}>
                Zurückziehen
            </Button>
        </p>
    );
}
