import type { IsoDate } from './types';
import type { IApiUser } from './IApiUser';

export interface IApiTeamCrest {
    /** Name of the icon, e.g. `Icon_Teams_Cat`. */
    icon: string;
    /** Name of the background color, e.g. `Crest_Blue`. */
    color: string;
}

export interface IApiTeamMember {
    user: IApiUser;
    /** In ms since the epoch. */
    joined_at: number;
    /** In ms since the epoch. */
    last_active_at: number;
}

export interface IApiTeamMessage {
    id: string;
    /** User id of the sender. */
    from: string;
    /** The text, or a serialized event (see `teamEventText`). */
    text: string;
    created_at: IsoDate;
}

export interface IApiTeam {
    team_id: string;
    name: string;
    crest: IApiTeamCrest | null;
    /** Key of the motto (see `teamMottoText`). */
    motto: string | null;
    /** User id of the captain. */
    captain_id: string;
    max_members: number;
    members: IApiTeamMember[];
    /** Names of former members by user id, as far as they are known. */
    former_member_names: Record<string, string>;
    /** `null` if the team has no chat. */
    chat_thread_id: string | null;
    /** What happened in the team, e.g. who joined. Not part of the chat thread. */
    events: IApiTeamMessage[];
}

export interface IApiTeamResponse {
    /** `null` if the user is in no team. */
    team: IApiTeam | null;
}

export interface IApiTeamChatResponse {
    messages: IApiTeamMessage[];
}
