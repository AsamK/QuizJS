// Registers this browser's Web Push subscription with the Quiz backend. The
// backend only pushes through its Firebase project, so the subscription is first
// exchanged for an FCM token (via a Firebase installation, as the Firebase JS SDK
// does) and that token is sent to user/registerPushId. DOM-free except for the
// ServiceWorkerRegistration passed in, so it runs in the page and in the worker
// (for pushsubscriptionchange).

import { magRegisterPushId, magUnregisterPushId } from '../api/api-mag';
import type { IMagAuth } from '../api/models';
import { createMagFetch } from '../settings';

import type { IFcmRegistration, IFirebaseInstallation } from './pushDb';
import { pushDbGet, pushDbSet } from './pushDb';

// The Firebase project the Quiz backend pushes through and the client app id to
// register under; the VAPID key is Firebase's fixed public web-push key.
const PROJECT_ID = 'quizduel-7c3db';
const API_KEY = 'AIzaSyDC_nZvCxJoW6cZx_lzU0a8MD2CnuAUjQc';
const APP_ID = '1:237281207878:android:5472310590a00189';
const VAPID_KEY =
    'BDOU99-h67HcA6JeFXHbSNMu7e2yNNu3RzoMj8TM4W88jITfq7ZmPvIM1Iv-4_l2LxQcYwhqby2xGpWwzjfAnG4';
const SDK_VERSION = 'w:0.6.9';

const INSTALLATIONS = `https://firebaseinstallations.googleapis.com/v1/projects/${PROJECT_ID}/installations`;
const REGISTRATIONS = `https://fcmregistrations.googleapis.com/v1/projects/${PROJECT_ID}/registrations`;

// Regenerate the installation auth token this long before it expires.
const AUTH_TOKEN_MARGIN_MS = 60 * 60 * 1000;

// Renew the FCM token this often, like the Firebase JS SDK.
const TOKEN_RENEWAL_MS = 7 * 24 * 60 * 60 * 1000;

function base64UrlToBytes(value: string): Uint8Array {
    const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
    return Uint8Array.from(binary, c => c.codePointAt(0)!);
}

function bytesToBase64Url(bytes: Uint8Array): string {
    return btoa(String.fromCodePoint(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replace(/=+$/, '');
}

/** A new Firebase Installation id (22 chars, high nibble 0x7 like the SDK). */
function newFid(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(17));
    // Set the high nibble to 0x7 while keeping the low nibble (no bitwise ops).
    bytes[0] = 0x70 + (bytes[0] % 0x10);
    return bytesToBase64Url(bytes).slice(0, 22);
}

interface IAuthTokenResponse {
    token: string;
    /** Lifetime like "604800s". */
    expiresIn: string;
}

function expiresAt(authToken: IAuthTokenResponse): number {
    return Date.now() + Number(authToken.expiresIn.replace(/s$/, '')) * 1000;
}

async function createInstallation(): Promise<IFirebaseInstallation> {
    const response = await fetch(INSTALLATIONS, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': API_KEY },
        body: JSON.stringify({
            fid: newFid(),
            authVersion: 'FIS_v2',
            appId: APP_ID,
            sdkVersion: SDK_VERSION,
        }),
    });
    if (!response.ok) {
        throw new Error(`Firebase installation failed: ${response.status}`);
    }
    const body = (await response.json()) as {
        fid: string;
        refreshToken: string;
        authToken: IAuthTokenResponse;
    };
    const installation = {
        fid: body.fid,
        refreshToken: body.refreshToken,
        authToken: body.authToken.token,
        authTokenExpiresAt: expiresAt(body.authToken),
    };
    await pushDbSet('installation', installation);
    return installation;
}

/** Regenerate an expired auth token; null if the installation is gone. */
async function refreshInstallation(
    installation: IFirebaseInstallation,
): Promise<IFirebaseInstallation | null> {
    const response = await fetch(`${INSTALLATIONS}/${installation.fid}/authTokens:generate`, {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
            'x-goog-api-key': API_KEY,
            authorization: `FIS_v2 ${installation.refreshToken}`,
        },
        body: JSON.stringify({ installation: { sdkVersion: SDK_VERSION, appId: APP_ID } }),
    });
    if (!response.ok) {
        return null;
    }
    const authToken = (await response.json()) as IAuthTokenResponse;
    const refreshed = {
        ...installation,
        authToken: authToken.token,
        authTokenExpiresAt: expiresAt(authToken),
    };
    await pushDbSet('installation', refreshed);
    return refreshed;
}

/** The stored installation with a valid auth token, or a new installation. */
async function getInstallation(): Promise<IFirebaseInstallation> {
    const stored = await pushDbGet('installation');
    if (stored == null) {
        return createInstallation();
    }
    if (stored.authTokenExpiresAt - AUTH_TOKEN_MARGIN_MS > Date.now()) {
        return stored;
    }
    return (await refreshInstallation(stored)) ?? (await createInstallation());
}

/** The browser's existing Web Push subscription, or a freshly created one. */
async function getSubscription(registration: ServiceWorkerRegistration): Promise<PushSubscription> {
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
        return existing;
    }
    return registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(VAPID_KEY) as BufferSource,
    });
}

/** Send a Web Push subscription to FCM, for a new token or to renew `token`. */
async function sendSubscription(subscription: PushSubscription, token?: string): Promise<Response> {
    const keys = subscription.toJSON().keys ?? {};
    const installation = await getInstallation();
    return fetch(token == null ? REGISTRATIONS : `${REGISTRATIONS}/${token}`, {
        method: token == null ? 'POST' : 'PATCH',
        headers: {
            'content-type': 'application/json',
            'x-goog-api-key': API_KEY,
            'x-goog-firebase-installations-auth': `FIS ${installation.authToken}`,
        },
        body: JSON.stringify({
            web: { endpoint: subscription.endpoint, p256dh: keys.p256dh, auth: keys.auth },
        }),
    });
}

/** Exchange a Web Push subscription for a new FCM token. */
async function createFcmToken(subscription: PushSubscription): Promise<string> {
    const response = await sendSubscription(subscription);
    if (!response.ok) {
        throw new Error(`FCM registration failed: ${response.status}`);
    }
    return ((await response.json()) as { token: string }).token;
}

/** Renew a token; returns the one to use from now on, or null if FCM rejects it. */
async function renewFcmToken(
    subscription: PushSubscription,
    token: string,
): Promise<string | null> {
    const response = await sendSubscription(subscription, token);
    if (response.ok) {
        return ((await response.json()) as { token?: string }).token ?? token;
    }
    // Too many requests or a server error say nothing about the token.
    if (response.status === 429 || response.status >= 500) {
        throw new Error(`FCM renewal failed: ${response.status}`);
    }
    return null;
}

/** The FCM token for a subscription: the stored one, renewed when due, or a new one. */
async function getFcmToken(
    subscription: PushSubscription,
    stored: IFcmRegistration | undefined,
): Promise<string> {
    const { endpoint } = subscription;
    const current = stored?.endpoint === endpoint ? stored : null;
    if (current && Date.now() - (current.renewedAt ?? 0) < TOKEN_RENEWAL_MS) {
        return current.token;
    }
    let token;
    try {
        token =
            (current && (await renewFcmToken(subscription, current.token))) ??
            (await createFcmToken(subscription));
    } catch (error) {
        if (!current) {
            throw error;
        }
        // It may well still work; the next registration tries to renew it again.
        return current.token;
    }
    await pushDbSet('fcm', { token, endpoint, renewedAt: Date.now() });
    return token;
}

/**
 * Register this browser for the account's pushes. The stored FCM token is
 * reused while the subscription endpoint is unchanged and FCM accepts it; a replaced
 * token is unregistered, so the backend never holds more than one for this browser.
 */
export async function registerPushToken(
    registration: ServiceWorkerRegistration,
    auth: IMagAuth,
): Promise<void> {
    await updateRegistration(registration, auth);
}

async function updateRegistration(
    registration: ServiceWorkerRegistration,
    auth: IMagAuth,
): Promise<void> {
    const previous = await pushDbGet('fcm');
    const subscription = await getSubscription(registration);
    const token = await getFcmToken(subscription, previous);
    const fetchRaw = createMagFetch();
    await magRegisterPushId(fetchRaw, auth, token, token);
    if (previous && previous.token !== token) {
        try {
            await magUnregisterPushId(fetchRaw, auth, previous.token, previous.token);
        } catch {
            /* the old token is dead anyway */
        }
    }
}

/** Remove the FCM registration and the Firebase installation (on disable). */
export async function deleteFcmToken(): Promise<void> {
    const installation = await pushDbGet('installation');
    const fcm = await pushDbGet('fcm');
    try {
        if (installation && fcm) {
            const current = (await refreshIfExpired(installation)) ?? installation;
            await fetch(`${REGISTRATIONS}/${fcm.token}`, {
                method: 'DELETE',
                headers: {
                    'x-goog-api-key': API_KEY,
                    'x-goog-firebase-installations-auth': `FIS ${current.authToken}`,
                },
            });
        }
        if (installation) {
            await fetch(`${INSTALLATIONS}/${installation.fid}`, {
                method: 'DELETE',
                headers: {
                    'x-goog-api-key': API_KEY,
                    authorization: `FIS_v2 ${installation.refreshToken}`,
                },
            });
        }
    } catch {
        /* a leftover server-side registration is harmless */
    }
}

async function refreshIfExpired(
    installation: IFirebaseInstallation,
): Promise<IFirebaseInstallation | null> {
    return installation.authTokenExpiresAt - AUTH_TOKEN_MARGIN_MS > Date.now()
        ? installation
        : refreshInstallation(installation);
}
