// Page-side registration of this browser for Quiz push notifications: register
// an FCM token with the backend (user/registerPushId) on login, unregister it on
// logout, and mirror the session and the last loaded game list into IndexedDB so the
// service worker can load and diff the game list when a push arrives.

import { magUnregisterPushId } from '../api/api-mag';
import type { IMagAuth } from '../api/models';
import { STORAGE_KEY_COOKIE } from '../consts';
import type { IGame } from '../redux/interfaces/IGame';
import { createMagFetch } from '../settings';

import { deleteFcmToken, registerPushToken } from './fcm';
import type { INotifyGame } from './gameNotifications';
import { pushDbClear, pushDbDelete, pushDbGet, pushDbSet } from './pushDb';

/** The current MAG session from the persisted cookie, or null if logged out. */
function currentAuth(): IMagAuth | null {
    const cookie = localStorage.getItem(STORAGE_KEY_COOKIE);
    if (!cookie) {
        return null;
    }
    try {
        const parsed = JSON.parse(cookie) as Partial<IMagAuth>;
        if (parsed.userId && parsed.session && parsed.locale) {
            return { userId: parsed.userId, session: parsed.session, locale: parsed.locale };
        }
    } catch {
        /* not a MAG auth cookie */
    }
    return null;
}

/** Whether this browser can receive push notifications at all. */
export function pushSupported(): boolean {
    return 'serviceWorker' in navigator && 'PushManager' in globalThis;
}

// Register and unregister run one at a time, so toggling quickly or a login
// during an unregister can't interleave their token and storage updates.
let pending: Promise<unknown> = Promise.resolve();
function serialized(task: () => Promise<void>): Promise<void> {
    const run = pending.then(task, task);
    pending = run.catch(() => null);
    return run;
}

/** Register again after this long, when the app comes back to the foreground. */
const REGISTRATION_CHECK_MS = 60 * 60 * 1000;

/** What this page last registered, null before that and after unregistering. */
let registered: { endpoint: string | undefined; at: number } | null = null;

/**
 * Register this browser's push token with the backend. Cheap to call often: nothing
 * is sent if this page registered the same subscription a short time ago.
 */
export function registerPush(): Promise<void> {
    return serialized(async () => {
        const auth = currentAuth();
        // getRegistration, not ready: without a worker (dev) ready never settles.
        const registration = pushSupported()
            ? await navigator.serviceWorker.getRegistration()
            : undefined;
        if (!auth || !registration?.active) {
            return;
        }
        const endpoint = (await registration.pushManager.getSubscription())?.endpoint;
        if (
            registered != null &&
            registered.endpoint === endpoint &&
            Date.now() - registered.at < REGISTRATION_CHECK_MS
        ) {
            return;
        }
        // The worker reads the session (and the last game list) from here.
        await pushDbSet('auth', auth);
        await registerPushToken(registration, auth);
        const subscription = await registration.pushManager.getSubscription();
        registered = { endpoint: subscription?.endpoint, at: Date.now() };
    });
}

/**
 * Unregister the push token from the backend and drop all local push state.
 * Call it while still logged in (it needs the session), e.g. before logout.
 */
export function unregisterPush(): Promise<void> {
    // First and without waiting for other tasks: the requests below can stall, and
    // the worker must not go on using the session.
    const sessionRemoved = pushDbDelete('auth').catch(() => {
        /* cleared again below */
    });
    return serialized(async () => {
        await sessionRemoved;
        registered = null;
        const auth = currentAuth();
        const fcm = await pushDbGet('fcm');
        try {
            if (auth && fcm) {
                await magUnregisterPushId(createMagFetch(), auth, fcm.token, fcm.token);
            }
        } catch {
            /* already gone, or offline; drop the local state anyway */
        }
        try {
            await deleteFcmToken();
            if (pushSupported()) {
                const registration = await navigator.serviceWorker.getRegistration();
                await (await registration?.pushManager.getSubscription())?.unsubscribe();
            }
        } finally {
            // Whatever failed above, no session or game data stays behind.
            await pushDbClear();
        }
    });
}

/**
 * Store that the chat with an opponent was shown in the app up to its newest message
 * (sent at `newestAt`, in ms since the epoch), so the worker doesn't announce it.
 */
export async function storePushChat(opponentId: string, newestAt: number): Promise<void> {
    const chats = await pushDbGet('chats');
    if (newestAt > (chats?.[opponentId] ?? 0)) {
        await pushDbSet('chats', { ...chats, [opponentId]: newestAt });
    }
}

/** Store a game list the app loaded as the worker's baseline for the next push. */
export async function storePushGames(games: readonly IGame[]): Promise<void> {
    const snapshot: INotifyGame[] = games.map(game => ({
        game_id: game.game_id,
        state: game.state,
        your_turn: game.your_turn,
        turn_reminder_at: game.turn_reminder_at,
        opponent_answers: game.opponent_answers,
        opponent: { name: game.opponent.name },
    }));
    await pushDbSet('games', snapshot);
}
