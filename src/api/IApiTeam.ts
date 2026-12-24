import type { IsoDate } from './types';
import type { IApiPopup } from './IApiPopup';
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

/** What the captain can change. */
export interface IApiTeamSettings {
    name: string;
    crest: IApiTeamCrest | null;
    /** Key of the motto (see `teamMottoText`). */
    motto: string | null;
    /** Whether everybody can join, without an invite or a request. */
    is_open: boolean;
}

/** A team as others see it. */
export interface IApiTeamSummary extends IApiTeamSettings {
    team_id: string;
    member_count: number;
    max_members: number;
}

export interface IApiTeamSearchResponse {
    teams: IApiTeamSummary[];
}

export interface IApiTeamRequestResponse {
    /** The team the user asked to join; `null` without an open request. */
    request: IApiTeamSummary | null;
}

export interface IApiTeam extends IApiTeamSettings {
    team_id: string;
    /** User id of the captain. */
    captain_id: string;
    moderator_ids: string[];
    max_members: number;
    members: IApiTeamMember[];
    /** Names of former members by user id, as far as they are known. */
    former_member_names: Record<string, string>;
    /** `null` if the team has no chat. */
    chat_thread_id: string | null;
    /** What happened in the team, e.g. who joined. Not part of the chat thread. */
    events: IApiTeamMessage[];
    /** Who asks to join. The captain and the moderators can answer. */
    requests: IApiTeamRequest[];
}

/** Somebody's request to join the own team. */
export interface IApiTeamRequest {
    user: IApiUser;
    type: string;
    argument: string;
}

/** An invite of a user to a team. */
export interface IApiTeamInvite {
    team_id: string;
    team_name: string;
    crest: IApiTeamCrest | null;
    member_count: number;
    max_members: number;
    inviter_id: string;
    /** `null` if it is not known; a known name can be empty. */
    inviter_name: string | null;
    invitee: IApiUser;
    /** In ms since the epoch. */
    expires_at: number;
}

export interface IApiTeamInvitesResponse {
    invites: IApiTeamInvite[];
}

export interface IApiTeamResponse {
    /** `null` if the user is in no team. */
    team: IApiTeam | null;
    /** Something to tell the user although the request succeeded. */
    popup?: IApiPopup;
}

export interface IApiTeamChatResponse {
    messages: IApiTeamMessage[];
}
