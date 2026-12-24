// What happened in a team comes as a serialized object with a single key, the event:
// `{"___clanMemberLeft":{"userId":123}}`.

interface IEventDetails {
    userId?: number;
    newName?: string;
    to?: { userId?: number };
    points?: number;
}

const EVENT_PREFIX = '{"___';

const EVENT_TEXTS: Record<string, (name: string, details: IEventDetails) => string> = {
    ___clanCreated: name => `${name} hat das Team gegründet`,
    ___clanNewMember: name => `${name} ist dem Team beigetreten`,
    ___clanNewMemberJoinedOnInvite: name => `${name} ist dem Team beigetreten`,
    ___clanMemberLeft: name => `${name} hat das Team verlassen`,
    ___clanMemberKickedDueToInactivity: name => `${name} wurde wegen Inaktivität entfernt`,
    ___clanNameUpdated: (_name, { newName }) => `Das Team heißt jetzt ${newName ?? ''}`,
    ___moderatorPromoted: name => `${name} ist jetzt Moderator`,
    ___moderatorDemoted: name => `${name} ist nicht mehr Moderator`,
    ___leadershipHandover: name => `${name} ist jetzt Kapitän`,
    ___taskCompletion: (name, { points }) =>
        `${name} hat ${points == null ? 'Punkte' : `${points} Punkte`} für das Team geholt`,
};

/** Whether a message is an event and not something a user wrote. */
export function isTeamEvent(message: string): boolean {
    return message.startsWith(EVENT_PREFIX);
}

/**
 * The text to show for an event, or `null` for one we can't show. `nameOf` gives the
 * name of a user by id, as it is put into the text.
 */
export function teamEventText(
    message: string,
    senderId: string,
    nameOf: (userId: string) => string,
): string | null {
    let event: Record<string, IEventDetails | null>;
    try {
        event = JSON.parse(message) as typeof event;
    } catch {
        return null;
    }
    for (const [type, details] of Object.entries(event)) {
        if (Object.hasOwn(EVENT_TEXTS, type)) {
            const userId = details?.to?.userId ?? details?.userId ?? senderId;
            return EVENT_TEXTS[type](nameOf(String(userId)), details ?? {});
        }
    }
    return null;
}
