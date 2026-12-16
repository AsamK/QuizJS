// The cached general game settings. The backend sends them as one large response,
// so they are kept across page loads.

import { STORAGE_KEY_SETTINGS } from '../consts';

import type { MagRawFetch } from './api-mag';
import { magGetSettings } from './api-mag';
import type { IMagSettings } from './models';

const HOUR_MS = 60 * 60 * 1000;
/** Cached settings are reloaded after this time. */
const MAX_AGE_MS = 24 * HOUR_MS;
/** Pause after a failed load, so it is not repeated with every request that needs them. */
const FAILURE_RETRY_MS = HOUR_MS / 4;

interface ISettingsCache {
    locale: string;
    loadedAt: number;
    settings: IMagSettings;
}

let cache: ISettingsCache | null = null;
let pendingLoad: Promise<void> | null = null;
let lastFailureAt = 0;

function readCache(locale: string): ISettingsCache | null {
    if (!cache) {
        try {
            const stored = localStorage.getItem(STORAGE_KEY_SETTINGS);
            cache = stored ? (JSON.parse(stored) as ISettingsCache) : null;
        } catch {
            /* unreadable cache: load again */
        }
    }
    return cache?.locale === locale ? cache : null;
}

async function reload(fetchRaw: MagRawFetch, locale: string): Promise<void> {
    try {
        const settings = await magGetSettings(fetchRaw, locale);
        cache = { locale, loadedAt: Date.now(), settings };
    } catch (error) {
        console.warn('Could not load the game settings', error);
        lastFailureAt = Date.now();
        return;
    }
    try {
        localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(cache));
    } catch {
        /* storage unavailable or full: keep the in-memory cache */
    }
}

/** The game settings loaded last, possibly outdated, or `null` if there are none yet. */
export function cachedSettings(locale: string): IMagSettings | null {
    return readCache(locale)?.settings ?? null;
}

/**
 * The game settings. Never rejects: if they cannot be loaded it resolves to
 * outdated ones or, without any, to `null`.
 */
export async function loadSettings(
    fetchRaw: MagRawFetch,
    locale: string,
): Promise<IMagSettings | null> {
    const cached = readCache(locale);
    const isStale = !cached || Date.now() - cached.loadedAt > MAX_AGE_MS;
    if (isStale && Date.now() - lastFailureAt > FAILURE_RETRY_MS) {
        pendingLoad ??= reload(fetchRaw, locale).finally(() => {
            pendingLoad = null;
        });
        await pendingLoad;
    }
    return cachedSettings(locale);
}
