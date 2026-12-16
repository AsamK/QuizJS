// Event bots (e.g. for holidays) invite the player during a fixed period. The
// backend only publishes the schedule; the client of the invited player sends
// the invite for the bot.

/** A period in which a bot invites the player to a game; times in ms since the epoch. */
export interface IBotEvent {
    eventId: number;
    /** The bot's (negative) user id. */
    botId: string;
    startsAt: number;
    /** The latest time for the invite to be sent. */
    inviteBy: number;
    endsAt: number;
}

const INVITE_TIME_STEPS = 1000;
/** Moves the invite time of a user from event to event. */
const EVENT_FACTOR = 7919;

/**
 * When the bot invites the given user: somewhere between the start of the event
 * and its latest invite time. Derived from the ids, so it is the same for every
 * client without having to be stored.
 */
function inviteTime(event: IBotEvent, userId: string): number {
    const step = (Number(userId) + event.eventId * EVENT_FACTOR) % INVITE_TIME_STEPS;
    return event.startsAt + ((event.inviteBy - event.startsAt) * step) / INVITE_TIME_STEPS;
}

/** The running events whose bot should have invited the user by now. */
export function dueBotEvents(events: IBotEvent[], userId: string, now: number): IBotEvent[] {
    return events.filter(event => inviteTime(event, userId) <= now && now < event.endsAt);
}
