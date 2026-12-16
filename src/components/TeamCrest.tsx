import React from 'react';

import type { IApiTeamCrest } from '../api/IApiTeam';
import { CREST_COLORS, CREST_ICONS } from '../utils/teamCrests';

import './TeamCrest.css';

const UNKNOWN_ICON = '👥';
const UNKNOWN_COLOR = CREST_COLORS.Crest_Blue;

interface ITeamCrestProps {
    crest: IApiTeamCrest | null;
}

function TeamCrest({ crest }: ITeamCrestProps): React.ReactElement<ITeamCrestProps> {
    const { from, to } = (crest && CREST_COLORS[crest.color]) ?? UNKNOWN_COLOR;
    return (
        <span
            className="qd-team-crest"
            style={{ backgroundImage: `linear-gradient(to top, ${from}, ${to})` }}
            aria-hidden="true"
        >
            {(crest && CREST_ICONS[crest.icon]?.emoji) ?? UNKNOWN_ICON}
        </span>
    );
}

export default TeamCrest;
