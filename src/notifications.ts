import { STORAGE_KEY_NOTIFICATIONS } from './consts';
import { pushSupported, unregisterPush } from './push/pushClient';

const listeners = new Set<() => void>();

/**
 * Notifications are delivered by push through the service worker, so both APIs
 * are needed and a worker must control the page (none in dev; after a hard
 * reload not until the next load).
 */
export function notificationsSupported(): boolean {
    return (
        typeof Notification !== 'undefined' &&
        pushSupported() &&
        navigator.serviceWorker.controller != null
    );
}

/** Whether the user turned notifications on and the browser still allows them. */
export function notificationsEnabled(): boolean {
    return (
        notificationsSupported() &&
        Notification.permission === 'granted' &&
        localStorage.getItem(STORAGE_KEY_NOTIFICATIONS) === 'true'
    );
}

/**
 * Subscribe to changes of notificationsSupported() and notificationsEnabled(),
 * for useSyncExternalStore. The worker can take control after the page loaded.
 */
export function subscribeNotifications(listener: () => void): () => void {
    listeners.add(listener);
    const serviceWorker = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
    serviceWorker?.addEventListener('controllerchange', listener);
    return () => {
        listeners.delete(listener);
        serviceWorker?.removeEventListener('controllerchange', listener);
    };
}

/**
 * Turns notifications on or off. Turning them on asks the browser for permission;
 * the setting is only stored if it is granted. Returns the resulting state.
 */
export async function setNotificationsEnabled(enabled: boolean): Promise<boolean> {
    if (
        enabled &&
        notificationsSupported() &&
        (await Notification.requestPermission()) === 'granted'
    ) {
        localStorage.setItem(STORAGE_KEY_NOTIFICATIONS, 'true');
    } else {
        localStorage.removeItem(STORAGE_KEY_NOTIFICATIONS);
    }
    for (const listener of listeners) {
        listener();
    }
    // Registering happens in useGameNotifications once the setting is on.
    if (!notificationsEnabled()) {
        void unregisterPush().catch(() => {
            /* best effort */
        });
    }
    return notificationsEnabled();
}
