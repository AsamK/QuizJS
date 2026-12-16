import React from 'react';

import type { IApiTeamCrest } from '../api/IApiTeam';

import './TeamCrest.css';

const ICONS: Record<string, string> = {
    Icon_Teams_Cheese: '🧀',
    Icon_Teams_RubberDucky: '🦆',
    Icon_Teams_Apple: '🍎',
    Icon_Teams_Cat: '🐱',
    Icon_Teams_Dog: '🐶',
    Icon_Teams_BookStack: '📚',
    'Icon_Teams_Knife&Fork': '🍴',
    Icon_Teams_Football: '⚽',
    Icon_Teams_Lightbulb: '💡',
    Icon_Teams_Fire: '🔥',
};
const UNKNOWN_ICON = '👥';

/** Start and end of the background gradient. */
const COLORS: Record<string, [string, string]> = {
    Crest_Red: ['#c3002f', '#ff4c50'],
    Crest_Orange: ['#e54810', '#ffb212'],
    Crest_Yellow: ['#f57700', '#fff24c'],
    Crest_Green: ['#018014', '#b8dd00'],
    Crest_Blue: ['#2440c6', '#65caea'],
    Crest_Violet: ['#6017e5', '#d791fa'],
    Crest_Pink: ['#b40092', '#ff8fba'],
};
const UNKNOWN_COLOR = COLORS.Crest_Blue;

interface ITeamCrestProps {
    crest: IApiTeamCrest | null;
}

function TeamCrest({ crest }: ITeamCrestProps): React.ReactElement<ITeamCrestProps> {
    const [from, to] = (crest && COLORS[crest.color]) ?? UNKNOWN_COLOR;
    return (
        <span
            className="qd-team-crest"
            style={{ backgroundImage: `linear-gradient(to top, ${from}, ${to})` }}
            aria-hidden="true"
        >
            {(crest && ICONS[crest.icon]) ?? UNKNOWN_ICON}
        </span>
    );
}

export default TeamCrest;
