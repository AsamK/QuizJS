// Tiny IndexedDB key/value store shared by the page and the service worker.
// localStorage is not available in a worker, so the data the push handler needs
// (the session to call the backend with, the last seen game list and chats to diff
// against, and the Firebase installation/token) lives here instead.

import type { IMagAuth } from '../api/models';
import type { INotifyGame } from './gameNotifications';
import type { NotificationAction } from './notificationAction';

const DB_NAME = 'qd-push';
const STORE = 'kv';

/** A Firebase installation, kept so its token can be refreshed and deleted. */
export interface IFirebaseInstallation {
    fid: string;
    refreshToken: string;
    authToken: string;
    /** Epoch ms after which authToken must be regenerated. */
    authTokenExpiresAt: number;
}

/** The FCM token registered for a Web Push subscription endpoint. */
export interface IFcmRegistration {
    token: string;
    endpoint: string;
    /** Epoch ms when the token was created or last renewed; missing in older entries. */
    renewedAt?: number;
}

interface IClickedNotification {
    action: NotificationAction;
    /** Epoch ms of the click. */
    clickedAt: number;
}

interface PushStoreShape {
    auth: IMagAuth;
    games: INotifyGame[];
    /**
     * Per opponent's user id when the newest known message of the chat with them was
     * sent, in ms since the epoch.
     */
    chats: Record<string, number>;
    installation: IFirebaseInstallation;
    fcm: IFcmRegistration;
    /** The last clicked notification, until the app has run its action. */
    clickedNotification: IClickedNotification;
}

function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.addEventListener('upgradeneeded', () => request.result.createObjectStore(STORE));
        request.addEventListener('success', () => resolve(request.result));
        request.addEventListener('error', () =>
            reject(request.error ?? new Error('IndexedDB open failed')),
        );
    });
}

async function run<T>(
    mode: IDBTransactionMode,
    body: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
    const db = await open();
    try {
        return await new Promise<T>((resolve, reject) => {
            const request = body(db.transaction(STORE, mode).objectStore(STORE));
            request.addEventListener('success', () => resolve(request.result as T));
            request.addEventListener('error', () =>
                reject(request.error ?? new Error('IndexedDB request failed')),
            );
        });
    } finally {
        db.close();
    }
}

export function pushDbGet<K extends keyof PushStoreShape>(
    key: K,
): Promise<PushStoreShape[K] | undefined> {
    return run('readonly', store => store.get(key));
}

export async function pushDbSet<K extends keyof PushStoreShape>(
    key: K,
    value: PushStoreShape[K],
): Promise<void> {
    await run('readwrite', store => store.put(value, key));
}

export async function pushDbDelete(key: keyof PushStoreShape): Promise<void> {
    await run('readwrite', store => store.delete(key));
}

/** Remove everything stored (on logout / when notifications are turned off). */
export async function pushDbClear(): Promise<void> {
    await run('readwrite', store => store.clear());
}
