import { STORAGE_KEY_BOT_SETTINGS } from '../consts';

import type { MagRawFetch } from './api-mag';
import { DEFAULT_BOT_CONFIG, magAsList, magGetBotConfig, magIsBot } from './api-mag';
import type { IBotConfig, IMagClassicGameRoom } from './models';

const HOUR_MS = 60 * 60 * 1000;
/** Cached settings are reloaded after this time, to get new bots and changed events. */
const MAX_AGE_MS = 24 * HOUR_MS;
/** Pause after a failed load, so game refreshes do not repeat it every time. */
const FAILURE_RETRY_MS = HOUR_MS / 4;

/** Increase when the cached data changes, so older caches are not used. */
const CACHE_VERSION = 2;

interface IBotCache {
    version: number;
    locale: string;
    loadedAt: number;
    bots: IBotConfig;
}

let cache: IBotCache | null = null;
let pendingLoad: Promise<void> | null = null;
let lastFailureAt = 0;

function readCache(locale: string): IBotCache | null {
    if (!cache) {
        try {
            const stored = localStorage.getItem(STORAGE_KEY_BOT_SETTINGS);
            cache = stored ? (JSON.parse(stored) as IBotCache) : null;
        } catch {
            /* unreadable cache: load again */
        }
    }
    return cache?.version === CACHE_VERSION && cache.locale === locale ? cache : null;
}

async function reload(fetchRaw: MagRawFetch, locale: string): Promise<void> {
    try {
        const bots = await magGetBotConfig(fetchRaw, locale);
        cache = { version: CACHE_VERSION, locale, loadedAt: Date.now(), bots };
    } catch (error) {
        // The games still work without them, with default avatars and strength.
        console.warn('Could not load bot settings', error);
        lastFailureAt = Date.now();
        return;
    }
    try {
        localStorage.setItem(STORAGE_KEY_BOT_SETTINGS, JSON.stringify(cache));
    } catch {
        /* storage unavailable or full: keep the in-memory cache */
    }
}

/** The bot settings, cached across page loads. Never rejects. */
export async function loadBotConfig(fetchRaw: MagRawFetch, locale: string): Promise<IBotConfig> {
    const cached = readCache(locale);
    const isStale = !cached || Date.now() - cached.loadedAt > MAX_AGE_MS;
    if (isStale && Date.now() - lastFailureAt > FAILURE_RETRY_MS) {
        pendingLoad ??= reload(fetchRaw, locale).finally(() => {
            pendingLoad = null;
        });
        await pendingLoad;
    }
    return readCache(locale)?.bots ?? DEFAULT_BOT_CONFIG;
}

/**
 * The bot settings needed to show the given rooms. Nothing is loaded unless a
 * bot takes part.
 */
export async function loadBotConfigForRooms(
    fetchRaw: MagRawFetch,
    locale: string,
    rooms: IMagClassicGameRoom[],
): Promise<IBotConfig> {
    const hasBot = rooms.some(({ room, inviter }) =>
        [
            ...(inviter ? [inviter] : []),
            ...magAsList(room.participants),
            ...magAsList(room.participantHistory),
        ].some(magIsBot),
    );
    return hasBot ? loadBotConfig(fetchRaw, locale) : DEFAULT_BOT_CONFIG;
}
