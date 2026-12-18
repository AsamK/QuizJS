import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiTeamSummary } from '../api/IApiTeam';
import { showTeamSearch } from '../redux/actions/ui.actions';
import {
    teamRequestSelector,
    teamSearchSelector,
    teamSelector,
} from '../redux/selectors/entities.selectors';
import {
    changeTeamLoadingSelector,
    searchTeamsLoadingSelector,
} from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { joinTeam, loadTeamRequest, requestToJoinTeam, searchTeams } from '../redux/thunks';
import { teamMottoText } from '../utils/teamMottos';

import { BackButton } from './BackButton';
import { Button } from './Button';
import TeamCrest from './TeamCrest';
import { TeamRequest } from './TeamRequest';
import './TeamSearch.css';

interface ITeamEntryProps {
    team: IApiTeamSummary;
    isRequested: boolean;
    /** Whether the user could join, i.e. is in no team. */
    canJoin: boolean;
}

function TeamEntry({
    team,
    isRequested,
    canJoin,
}: ITeamEntryProps): React.ReactElement<ITeamEntryProps> {
    const isChanging = useSelector(changeTeamLoadingSelector);
    const dispatch = useThunkDispatch();

    const motto = teamMottoText(team.motto);
    const isFull = team.member_count >= team.max_members;
    let buttonText = team.is_open ? 'Beitreten' : 'Beitritt anfragen';
    if (isRequested) {
        buttonText = 'Angefragt';
    } else if (isFull) {
        buttonText = 'Voll';
    }
    return (
        <div className="qd-team-search_entry">
            <div className="qd-team-search_team">
                <TeamCrest crest={team.crest} />
                {team.name}
                <div className="qd-team-search_info">
                    {team.member_count}/{team.max_members} Mitglieder,{' '}
                    {team.is_open ? 'öffentlich' : 'privat'}
                    {motto == null ? null : <div>„{motto}“</div>}
                </div>
            </div>
            <Button
                onClick={() => dispatch(team.is_open ? joinTeam(team) : requestToJoinTeam(team))}
                disabled={!canJoin || isChanging || isRequested || isFull}
            >
                {buttonText}
            </Button>
        </div>
    );
}

/** Finds teams to join, or to ask for that. */
function TeamSearch(): React.ReactElement {
    const { text: shownText, teams } = useSelector(teamSearchSelector);
    const ownTeam = useSelector(teamSelector);
    const request = useSelector(teamRequestSelector);
    const isSearching = useSelector(searchTeamsLoadingSelector);

    const dispatch = useThunkDispatch();
    const onBack = React.useCallback(() => dispatch(showTeamSearch(false)), [dispatch]);

    const [text, setText] = React.useState('');

    React.useEffect(() => {
        dispatch(searchTeams(''));
        dispatch(loadTeamRequest());
    }, [dispatch]);

    return (
        <div className="qd-team-search">
            <BackButton onClick={onBack} />
            <h2>Team beitreten</h2>
            <TeamRequest />
            <form
                className="qd-team-search_form"
                onSubmit={e => {
                    e.preventDefault();
                    dispatch(searchTeams(text.trim()));
                }}
            >
                <input
                    type="search"
                    placeholder="Teamname oder Team-ID"
                    aria-label="Teamname oder Team-ID"
                    value={text}
                    onChange={e => setText(e.target.value)}
                />
                <Button type="submit" disabled={isSearching} showLoadingIndicator={isSearching}>
                    Suchen
                </Button>
            </form>
            <h3>{shownText ? `Teams zu „${shownText}“:` : 'Vorschläge:'}</h3>
            {teams.map(team => (
                <TeamEntry
                    key={team.team_id}
                    team={team}
                    isRequested={team.team_id === request?.team_id}
                    canJoin={!ownTeam}
                />
            ))}
            {teams.length === 0 && !isSearching ? <p>Keine Teams gefunden.</p> : null}
            {shownText || teams.length === 0 ? null : (
                <Button onClick={() => dispatch(searchTeams(''))} disabled={isSearching}>
                    Andere Teams anzeigen
                </Button>
            )}
        </div>
    );
}

export default TeamSearch;
