/// <reference lib="es2015" />
/// <reference lib="webworker" />
declare var self: ServiceWorkerGlobalScope;
import type { IMagAuth } from './api/models';
import { NOTIFICATION_CLICK_MESSAGE, PUSH_REFRESH_MESSAGE } from './consts';
import { chatNotifications } from './push/chatNotifications';
import { registerPushToken } from './push/fcm';
import { fetchNotifyGames, gameNotifications } from './push/gameNotifications';
import type { INotifyGameUpdate } from './push/gameNotifications';
import { notificationActionToHash } from './push/notificationAction';
import type { NotificationAction } from './push/notificationAction';
import { pushDbGet, pushDbSet } from './push/pushDb';
import { loadWithRetry } from './push/retry';
import { createMagFetch } from './settings';

type ManifestEntry = {
    url: string;
    revision: string | null;
};

const INJECTED_MANIFEST: ManifestEntry[] = (self as any).__WB_MANIFEST;
// Caches are shared by everything on the origin: only touch those with our prefix.
const CACHE_PREFIX = 'qd-cache-';
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const META_ENTRY = '__meta-data__';
const NAVIGATE_TARGET = '.';
/** Tag of the notification shown when the details could not be loaded. */
const NEWS_TAG = 'news';

/** The data attached to our notifications. */
interface INotificationData {
    /** What a click does besides opening the app. */
    action: NotificationAction | null;
}

const MANIFEST = INJECTED_MANIFEST.map(entry => ({
    ...entry,
    url: new URL(entry.url, location.toString()).toString(),
}));

const metadataMap = manifestToMap(MANIFEST);

self.addEventListener('install', event => {
    // If this fails the previous worker stays active and the browser tries again later.
    event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches
            .keys()
            .then(cacheNames =>
                Promise.all(
                    cacheNames
                        .filter(
                            cacheName =>
                                cacheName.startsWith(CACHE_PREFIX) && cacheName !== CACHE_NAME,
                        )
                        .map(cacheName => caches.delete(cacheName)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') {
        return;
    }

    if (event.request.mode === 'navigate') {
        event.respondWith(fromCacheFallbackNetwork(NAVIGATE_TARGET));
    } else if (metadataMap.has(event.request.url)) {
        event.respondWith(fromCacheFallbackNetwork(event.request));
    }
});

// Opens the app and runs the action of the clicked notification.
self.addEventListener('notificationclick', event => {
    event.notification.close();
    const action = (event.notification.data as INotificationData | null)?.action;
    event.waitUntil(
        (async () => {
            // Firefox for Android opens the installed app itself. Its page may not exist
            // yet, and openWindow can then fail or open a browser tab instead, so leave
            // the action for the app to pick up when it starts.
            if (action) {
                await pushDbSet('clickedNotification', {
                    action,
                    clickedAt: Date.now(),
                }).catch(() => {
                    /* best effort */
                });
            }
            const windows = await self.clients.matchAll({
                type: 'window',
                includeUncontrolled: true,
            });
            // The origin can have windows of other sites outside our scope.
            const client = windows.find(({ url }) => url.startsWith(self.registration.scope));
            if (client == null) {
                // A message could arrive before the new page listens, so use the URL.
                await self.clients.openWindow(
                    action ? NAVIGATE_TARGET + notificationActionToHash(action) : NAVIGATE_TARGET,
                );
                return;
            }
            await client.focus();
            if (action) {
                client.postMessage({ type: NOTIFICATION_CLICK_MESSAGE, action });
            }
        })(),
    );
});

// A push from the Quiz backend doesn't say what happened (at most which list or room
// changed), so reload the game list and the chats, diff them against the last seen
// ones and show notifications for what is new.
// One event can cause several pushes at once: handle them one after the other, so
// each is compared with the list the previous one stored.
let pushQueue: Promise<void> = Promise.resolve();
self.addEventListener('push', event => {
    pushQueue = pushQueue.then(handlePush).catch(error => {
        console.warn('[SW] Could not handle a push', error);
    });
    event.waitUntil(pushQueue);
});

async function handlePush(): Promise<void> {
    // The app is on screen: let it reload the list (which also updates the
    // stored baseline) instead of notifying about what the user is looking at.
    const visible = await visibleWindows();
    if (visible.length > 0) {
        for (const client of visible) {
            client.postMessage({ type: PUSH_REFRESH_MESSAGE });
        }
        await closeNewsNotification();
        return;
    }
    const auth = await pushDbGet('auth');
    if (!auth) {
        return;
    }
    let shown = 0;
    let complete;
    try {
        const games = await loadWithRetry(() => fetchNotifyGames(createMagFetch(), auth));
        shown += await notifyGames(games);
        const chats = await notifyChats(auth, games);
        shown += chats.shown;
        complete = chats.complete;
    } catch (error) {
        complete = false;
    }
    if (complete) {
        await closeNewsNotification();
    } else if (shown === 0 && (await visibleWindows()).length === 0) {
        await showNewsNotification();
        return;
    }
}

async function visibleWindows(): Promise<WindowClient[]> {
    const windows = await self.clients.matchAll({ type: 'window' });
    return windows.filter(client => client.visibilityState === 'visible');
}

/** Show what changed since the last seen game list; returns the number of notifications. */
async function notifyGames(games: INotifyGameUpdate[]): Promise<number> {
    const previous = await pushDbGet('games');
    await pushDbSet('games', games);
    // No baseline yet (the app hasn't loaded a game list since notifications were
    // turned on): adopt this list silently so the next push can diff against it,
    // instead of announcing every existing game at once.
    if (previous == null) {
        return 0;
    }
    const notifications = gameNotifications(previous, games);
    for (const { title, body, gameId } of notifications) {
        await showNotification(title, body, `game-${gameId}`, { type: 'game', gameId });
    }
    return notifications.length;
}

/** Show the chat messages that arrived since the last check. */
async function notifyChats(
    auth: IMagAuth,
    games: readonly INotifyGameUpdate[],
): Promise<{ shown: number; complete: boolean }> {
    const { notifications, times, complete } = await loadWithRetry(
        async () => chatNotifications(createMagFetch(), auth, await pushDbGet('chats'), games),
        result => result.complete,
    );
    await pushDbSet('chats', times);
    for (const { title, body, chatThreadId, gameId } of notifications) {
        const action: NotificationAction | null = gameId === null ? null : { type: 'game', gameId };
        await showNotification(title, body, `chat-${chatThreadId}`, action);
    }
    return { shown: notifications.length, complete };
}

/** Tell that something happened when it could not be loaded what. */
function showNewsNotification(): Promise<void> {
    return self.registration.showNotification('Es gibt Neuigkeiten', {
        body: 'Öffne die App, um sie zu sehen.',
        tag: NEWS_TAG,
        data: { action: null } satisfies INotificationData,
    });
}

/** Remove the general notification once the app or a later push shows the details. */
async function closeNewsNotification(): Promise<void> {
    for (const notification of await self.registration.getNotifications({ tag: NEWS_TAG })) {
        notification.close();
    }
}

/** Show a notification that runs `action` when clicked, or just opens the app if `null`. */
function showNotification(
    title: string,
    body: string,
    tag: string,
    action: NotificationAction | null,
): Promise<void> {
    const data: INotificationData = { action };
    return self.registration.showNotification(title, {
        body,
        tag,
        // Alert again if an older notification with the same tag is still shown.
        renotify: true,
        data,
    } as NotificationOptions);
}

// The browser can rotate the push subscription; get a fresh FCM token and
// re-register it so pushes keep arriving.
self.addEventListener('pushsubscriptionchange', event => {
    event.waitUntil(resubscribePush());
});

async function resubscribePush(): Promise<void> {
    const auth = await pushDbGet('auth');
    if (!auth) {
        return;
    }
    try {
        await registerPushToken(self.registration, auth);
    } catch {
        /* registerPushToken logs it; the app tries again when it is opened */
    }
}

async function precache(): Promise<void> {
    const cache = await caches.open(CACHE_NAME);

    let oldMetadata;
    try {
        oldMetadata = manifestToMap(await getCurrentMetadata());
    } catch (e) {
        console.warn('[SW] Invalid cache metadata', e);
        oldMetadata = new Map();
    }

    const newUrls = [
        NAVIGATE_TARGET,
        ...MANIFEST.filter(entry => entry.revision !== oldMetadata.get(entry.url)).map(
            entry => entry.url,
        ),
    ];
    // Load everything before changing the cache: the active worker still uses it, so
    // a failed update must leave it as it is.
    const responses = await Promise.all(newUrls.map(fetchAsset));
    await Promise.all(responses.map((response, i) => cache.put(newUrls[i], response)));
    await storeCurrentMetadata(MANIFEST);

    // Cleanup old assets
    await Promise.all(
        [...oldMetadata.keys()].filter(url => !metadataMap.has(url)).map(url => cache.delete(url)),
    );
}

/** Load a file from the server, bypassing the HTTP cache, which may hold an old version. */
async function fetchAsset(url: string): Promise<Response> {
    const response = await fetch(url, { cache: 'reload' });
    if (!response.ok) {
        throw new Error(`Could not load ${url}: ${response.status}`);
    }
    return response;
}

async function fromCacheFallbackNetwork(request: RequestInfo): Promise<Response> {
    const cache = await caches.open(CACHE_NAME);
    const response = await cache.match(request);

    return response || fetch(request);
}

async function getCurrentMetadata(): Promise<ManifestEntry[]> {
    const cache = await caches.open(CACHE_NAME);
    const response = await cache.match(META_ENTRY);

    if (!response) {
        return [];
    }

    return await response.json();
}

async function storeCurrentMetadata(manifest: ManifestEntry[]): Promise<void> {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(META_ENTRY, new Response(JSON.stringify(manifest)));
}

function manifestToMap(manifest: ManifestEntry[]): Map<string, string> {
    const map = new Map();
    for (const entry of manifest) {
        map.set(entry.url, entry.revision);
    }
    return map;
}
