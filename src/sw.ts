/// <reference lib="es2015" />
/// <reference lib="webworker" />
declare var self: ServiceWorkerGlobalScope;
import { NOTIFICATION_CLICK_MESSAGE, PUSH_REFRESH_MESSAGE } from './consts';
import { registerPushToken } from './push/fcm';
import { fetchNotifyGames, gameNotifications } from './push/gameNotifications';
import { pushDbGet, pushDbSet } from './push/pushDb';
import { createMagFetch } from './settings';

type ManifestEntry = {
    url: string;
    revision: string | null;
};

const INJECTED_MANIFEST: ManifestEntry[] = (self as any).__WB_MANIFEST;
const CACHE_NAME = 'qd-cache-v1';
const META_ENTRY = '__meta-data__';
const NAVIGATE_TARGET = '.';

const MANIFEST = INJECTED_MANIFEST.map(entry => ({
    ...entry,
    url: new URL(entry.url, location.toString()).toString(),
}));

const metadataMap = manifestToMap(MANIFEST);

self.addEventListener('install', event => {
    self.skipWaiting();
    event.waitUntil(
        precache().catch(e => console.error('SW precache failed: ' + JSON.stringify(e))),
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches
            .keys()
            .then(cacheNames =>
                Promise.all(
                    cacheNames
                        .filter(cacheName => cacheName !== CACHE_NAME)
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

    if (metadataMap.has(event.request.url)) {
        event.respondWith(fromCacheFallbackNetwork(event.request));
    }

    if (event.request.mode === 'navigate') {
        event.respondWith(fromCacheFallbackNetwork(NAVIGATE_TARGET));
    }
});

// Opens the app on a clicked game notification.
self.addEventListener('notificationclick', event => {
    event.notification.close();
    const data = event.notification.data as { gameId?: number } | null;
    event.waitUntil(
        (async () => {
            const windows = await self.clients.matchAll({
                type: 'window',
                includeUncontrolled: true,
            });
            const client = windows[0] ?? (await self.clients.openWindow(NAVIGATE_TARGET));
            if (client == null) {
                return;
            }
            await client.focus();
            client.postMessage({ type: NOTIFICATION_CLICK_MESSAGE, gameId: data?.gameId });
        })(),
    );
});

// A push from the Quiz backend doesn't say what happened (at most which list or room
// changed), so reload the game list, diff it against the last seen one and show a
// notification for what happened in a game.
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
    const windows = await self.clients.matchAll({ type: 'window' });
    const visible = windows.filter(client => client.visibilityState === 'visible');
    if (visible.length > 0) {
        for (const client of visible) {
            client.postMessage({ type: PUSH_REFRESH_MESSAGE });
        }
        return;
    }
    const auth = await pushDbGet('auth');
    if (!auth) {
        return;
    }
    let games;
    try {
        games = await fetchNotifyGames(createMagFetch(), auth);
    } catch {
        return;
    }
    const previous = await pushDbGet('games');
    await pushDbSet('games', games);
    // No baseline yet (the app hasn't loaded a game list since notifications were
    // turned on): adopt this list silently so the next push can diff against it,
    // instead of announcing every existing game at once.
    if (previous == null) {
        return;
    }
    for (const notification of gameNotifications(previous, games)) {
        await self.registration.showNotification(notification.title, {
            body: notification.body,
            tag: `game-${notification.gameId}`,
            // Alert again if an older notification of the game is still shown.
            renotify: true,
            data: { gameId: notification.gameId },
        } as NotificationOptions);
    }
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
        /* nothing we can do from here */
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

    const waitFor = [];
    // Add navigate target
    waitFor.push(cache.add(NAVIGATE_TARGET));

    // Add new assets
    for (const entry of MANIFEST) {
        if (entry.revision === oldMetadata.get(entry.url)) {
            continue;
        }
        waitFor.push(cache.add(entry.url));
    }

    // Cleanup old assets
    for (const oldEntryUrl of oldMetadata.keys()) {
        if (metadataMap.has(oldEntryUrl)) {
            continue;
        }

        waitFor.push(
            cache.delete(oldEntryUrl).then(() => {
                /*ignore*/
            }),
        );
    }

    await Promise.all(waitFor);
    await storeCurrentMetadata(MANIFEST);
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
