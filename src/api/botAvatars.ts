import { STORAGE_KEY_BOT_AVATARS } from '../consts';

import type { MagRawFetch } from './api-mag';
import { magAsList, magGetBotAvatars, magIsBot } from './api-mag';
import type { IMagClassicGameRoom, MagBotAvatars } from './models';

const HOUR_MS = 60 * 60 * 1000;
/** Cached avatars are reloaded after this time. */
const MAX_AGE_MS = 7 * 24 * HOUR_MS;
/** A bot missing from the cache triggers a reload, but at most this often. */
const MISSING_BOT_RETRY_MS = 24 * HOUR_MS;
/** Pause after a failed load, so game refreshes do not repeat it every time. */
const FAILURE_RETRY_MS = HOUR_MS / 4;

interface IBotAvatarCache {
    locale: string;
    loadedAt: number;
    avatars: MagBotAvatars;
}

let cache: IBotAvatarCache | null = null;
let pendingLoad: Promise<void> | null = null;
let lastFailureAt = 0;

function readCache(locale: string): IBotAvatarCache | null {
    if (!cache) {
        try {
            const stored = localStorage.getItem(STORAGE_KEY_BOT_AVATARS);
            cache = stored ? (JSON.parse(stored) as IBotAvatarCache) : null;
        } catch {
            /* unreadable cache: load again */
        }
    }
    return cache?.locale === locale ? cache : null;
}

async function reload(fetchRaw: MagRawFetch, locale: string): Promise<void> {
    try {
        const avatars = await magGetBotAvatars(fetchRaw, locale);
        cache = { locale, loadedAt: Date.now(), avatars };
    } catch (error) {
        // Avatars are optional: the games are still shown, with default avatars.
        console.warn('Could not load bot avatars', error);
        lastFailureAt = Date.now();
        return;
    }
    try {
        localStorage.setItem(STORAGE_KEY_BOT_AVATARS, JSON.stringify(cache));
    } catch {
        /* storage unavailable or full: keep the in-memory cache */
    }
}

/**
 * The bot avatars needed to show the given rooms. Nothing is loaded unless a bot
 * takes part; the result is cached across page loads. Never rejects.
 */
export async function loadBotAvatars(
    fetchRaw: MagRawFetch,
    locale: string,
    rooms: IMagClassicGameRoom[],
): Promise<MagBotAvatars> {
    const botIds = rooms
        .flatMap(({ room, inviter }) => [
            ...(inviter ? [inviter] : []),
            ...magAsList(room.participants),
            ...magAsList(room.participantHistory),
        ])
        .filter(magIsBot)
        .map(bot => String(bot.userId));
    if (botIds.length === 0) {
        return {};
    }

    const cached = readCache(locale);
    const age = cached ? Date.now() - cached.loadedAt : Infinity;
    const isMissing = botIds.some(id => cached?.avatars[id] == null);
    const isStale = age > MAX_AGE_MS || (isMissing && age > MISSING_BOT_RETRY_MS);
    if (isStale && Date.now() - lastFailureAt > FAILURE_RETRY_MS) {
        pendingLoad ??= reload(fetchRaw, locale).finally(() => {
            pendingLoad = null;
        });
        await pendingLoad;
    }
    return readCache(locale)?.avatars ?? {};
}
