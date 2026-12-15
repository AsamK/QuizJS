import { STORAGE_KEY_BOT_SETTINGS } from '../consts';

import type { MagRawFetch } from './api-mag';
import { DEFAULT_BOT_CONFIG, magAsList, magGetBotConfig, magIsBot } from './api-mag';
import type { IBotConfig, IMagClassicGameRoom } from './models';

const HOUR_MS = 60 * 60 * 1000;
/** Cached settings are reloaded after this time. */
const MAX_AGE_MS = 7 * 24 * HOUR_MS;
/** A bot missing from the cache triggers a reload, but at most this often. */
const MISSING_BOT_RETRY_MS = 24 * HOUR_MS;
/** Pause after a failed load, so game refreshes do not repeat it every time. */
const FAILURE_RETRY_MS = HOUR_MS / 4;

interface IBotCache {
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
    return cache?.locale === locale ? cache : null;
}

async function reload(fetchRaw: MagRawFetch, locale: string): Promise<void> {
    try {
        const bots = await magGetBotConfig(fetchRaw, locale);
        cache = { locale, loadedAt: Date.now(), bots };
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

/**
 * The bot settings needed for the given rooms. Nothing is loaded unless a bot
 * takes part; the result is cached across page loads. Never rejects.
 */
export async function loadBotConfig(
    fetchRaw: MagRawFetch,
    locale: string,
    rooms: IMagClassicGameRoom[],
): Promise<IBotConfig> {
    const botIds = rooms
        .flatMap(({ room, inviter }) => [
            ...(inviter ? [inviter] : []),
            ...magAsList(room.participants),
            ...magAsList(room.participantHistory),
        ])
        .filter(magIsBot)
        .map(bot => String(bot.userId));
    if (botIds.length === 0) {
        return DEFAULT_BOT_CONFIG;
    }

    const cached = readCache(locale);
    const age = cached ? Date.now() - cached.loadedAt : Infinity;
    const isMissing = botIds.some(id => cached?.bots.avatars[id] == null);
    const isStale = age > MAX_AGE_MS || (isMissing && age > MISSING_BOT_RETRY_MS);
    if (isStale && Date.now() - lastFailureAt > FAILURE_RETRY_MS) {
        pendingLoad ??= reload(fetchRaw, locale).finally(() => {
            pendingLoad = null;
        });
        await pendingLoad;
    }
    return readCache(locale)?.bots ?? DEFAULT_BOT_CONFIG;
}
