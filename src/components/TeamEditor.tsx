import React from 'react';
import { useSelector } from 'react-redux';

import type { IApiTeamSettings } from '../api/IApiTeam';
import { showTeamEditor } from '../redux/actions/ui.actions';
import { teamSelector } from '../redux/selectors/entities.selectors';
import { changeTeamLoadingSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { createTeam, updateTeam } from '../redux/thunks';
import { CREST_COLORS, CREST_ICONS } from '../utils/teamCrests';
import { TEAM_MOTTOS } from '../utils/teamMottos';

import { BackButton } from './BackButton';
import { Button } from './Button';
import TeamCrest from './TeamCrest';
import './TeamEditor.css';

const MAX_NAME_LENGTH = 30;

const NEW_TEAM: IApiTeamSettings = {
    name: '',
    motto: 'teams_motto1',
    crest: { icon: 'Icon_Teams_Cat', color: 'Crest_Blue' },
    is_open: false,
};

interface IChoiceProps {
    label: string;
    selected: boolean;
    onSelect: () => void;
    children: React.ReactNode;
}

function Choice({
    label,
    selected,
    onSelect,
    children,
}: IChoiceProps): React.ReactElement<IChoiceProps> {
    return (
        <button
            type="button"
            className={
                'qd-team-editor_choice' + (selected ? ' qd-team-editor_choice--selected' : '')
            }
            title={label}
            aria-label={label}
            aria-pressed={selected}
            onClick={onSelect}
        >
            {children}
        </button>
    );
}

/** Changes the own team, or creates one if the user is in none. */
function TeamEditor(): React.ReactElement {
    const currentTeam = useSelector(teamSelector);
    const isSaving = useSelector(changeTeamLoadingSelector);

    const dispatch = useThunkDispatch();
    const onBack = React.useCallback(() => dispatch(showTeamEditor(false)), [dispatch]);

    // The team as it was when the editor opened: only what the user changed is saved.
    const [team] = React.useState(currentTeam);
    const [settings, setSettings] = React.useState<IApiTeamSettings>(() =>
        team
            ? { name: team.name, motto: team.motto, crest: team.crest, is_open: team.is_open }
            : NEW_TEAM,
    );
    const change = (changes: Partial<IApiTeamSettings>) =>
        setSettings(current => ({ ...current, ...changes }));

    const name = settings.name.trim();
    const crest = { ...NEW_TEAM.crest!, ...settings.crest };

    return (
        <div className="qd-team-editor">
            <BackButton onClick={onBack} />
            <h2>
                <TeamCrest crest={settings.crest} />
                {name || 'Neues Team'}
            </h2>
            <form
                className="qd-team-editor_form"
                onSubmit={e => {
                    e.preventDefault();
                    const newSettings = { ...settings, name };
                    dispatch(team ? updateTeam(team, newSettings) : createTeam(newSettings));
                }}
            >
                <label>
                    Name:
                    <input
                        type="text"
                        required
                        // Not only spaces
                        pattern=".*\S.*"
                        maxLength={MAX_NAME_LENGTH}
                        value={settings.name}
                        onChange={e => change({ name: e.target.value })}
                    />
                </label>
                <label>
                    Motto:
                    <select
                        required
                        value={settings.motto ?? ''}
                        onChange={e => change({ motto: e.target.value })}
                    >
                        {settings.motto == null ? <option value="">Bitte wählen</option> : null}
                        {Object.entries(TEAM_MOTTOS).map(([key, text]) => (
                            <option key={key} value={key}>
                                {text}
                            </option>
                        ))}
                    </select>
                </label>
                <div>
                    Wappen:
                    <div className="qd-team-editor_choices">
                        {Object.entries(CREST_ICONS).map(([icon, { label }]) => (
                            <Choice
                                key={icon}
                                label={label}
                                selected={settings.crest?.icon === icon}
                                onSelect={() => change({ crest: { ...crest, icon } })}
                            >
                                <TeamCrest crest={{ ...crest, icon }} />
                            </Choice>
                        ))}
                    </div>
                    <div className="qd-team-editor_choices">
                        {Object.entries(CREST_COLORS).map(([color, { label }]) => (
                            <Choice
                                key={color}
                                label={label}
                                selected={settings.crest?.color === color}
                                onSelect={() => change({ crest: { ...crest, color } })}
                            >
                                <TeamCrest crest={{ ...crest, color }} />
                            </Choice>
                        ))}
                    </div>
                </div>
                <div>
                    <label>
                        <input
                            type="radio"
                            name="is_open"
                            checked={!settings.is_open}
                            onChange={() => change({ is_open: false })}
                        />
                        Privat: beitreten nur mit Einladung oder nach Anfrage
                    </label>
                    <label>
                        <input
                            type="radio"
                            name="is_open"
                            checked={settings.is_open}
                            onChange={() => change({ is_open: true })}
                        />
                        Öffentlich: jeder kann beitreten
                    </label>
                </div>
                <Button type="submit" disabled={isSaving} showLoadingIndicator={isSaving}>
                    {team ? 'Speichern' : 'Team erstellen'}
                </Button>
            </form>
        </div>
    );
}

export default TeamEditor;
