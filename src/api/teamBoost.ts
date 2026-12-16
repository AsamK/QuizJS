// The daily team boost: each team member who starts a game contributes one point per
// boost day. The clients keep the score, by storing in the team's dictionary when each
// member last contributed.
//
// The stored time is a 64-bit integer: the lower 62 bits are 100 ns ticks since year 1,
// the upper two the kind of time (01 = UTC). It is beyond the safe integers.

import type { IMagTeamBoostConfig } from './models';

const TICKS_PER_MS = 10_000n;
const EPOCH_TICKS = 621_355_968_000_000_000n;
const TICKS_BITS = 62;
const UTC_KIND = 2n ** BigInt(TICKS_BITS);

/** The key of a member's last contribution in the team's dictionary. */
export function boostKey(userId: string): string {
    return `${userId}_boost_ts`;
}

/** The serialized dictionary entry for a contribution at `time` (ms since the epoch). */
export function boostEntry(userId: string, time: number): string {
    const value = BigInt(time) * TICKS_PER_MS + EPOCH_TICKS + UTC_KIND;
    return `{${JSON.stringify(boostKey(userId))}:${value}}`;
}

/** When a stored contribution was made, in ms since the epoch; 0 if there is none. */
export function boostTime(value: unknown): number {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
        return 0;
    }
    // JSON.parse rounds the value, but only by a fraction of a millisecond.
    const ticks = BigInt.asUintN(TICKS_BITS, BigInt(value));
    return Number((ticks - EPOCH_TICKS) / TICKS_PER_MS);
}

/** Parse a duration `days:hours:minutes:seconds`. */
function parseDuration(duration: string): number {
    const [days, hours, minutes, seconds] = duration.split(':').map(Number);
    return (((days * 24 + hours) * 60 + minutes) * 60 + seconds) * 1000;
}

/**
 * When the boost day at `now` started, in ms since the epoch; `null` if there is no
 * boost at the moment.
 */
export function boostDayStart(config: IMagTeamBoostConfig | undefined, now: number): number | null {
    if (!config?.Enabled || !config.StartTime || !config.Duration) {
        return null;
    }
    // `YYYY/MM/DD hh:mm`
    const [year, month, day, hour, minute] = config.StartTime.split(/\D/).map(Number);
    const start = Date.UTC(year, month - 1, day, hour, minute);
    const duration = parseDuration(config.Duration);
    if (!Number.isFinite(start) || !(duration > 0) || now < start) {
        return null;
    }
    return now - ((now - start) % duration);
}
