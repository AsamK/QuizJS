import React from 'react';
import { useSelector } from 'react-redux';

import { PUSH_REFRESH_MESSAGE } from '../consts';
import {
    notificationsEnabled,
    notificationsSupported,
    subscribeNotifications,
} from '../notifications';
import { registerPush, storePushChat, storePushGames } from '../push/pushClient';
import type { IAppStore } from '../redux/interfaces/IAppStore';
import { unsortedGamesSelector } from '../redux/selectors/entities.selectors';
import { chatMessagesSelector, shownChatUserIdSelector } from '../redux/selectors/ui.selectors';
import { useThunkDispatch } from '../redux/store';
import { refreshAfterPush } from '../redux/thunks';

import { useRefresh } from './utils';

/** One event can cause several pushes at once; wait this long to reload only once. */
const PUSH_REFRESH_DELAY_MS = 200;

/** Whether game notifications are on; updates when they are turned on or off. */
export function useNotificationsEnabled(): boolean {
    return React.useSyncExternalStore(subscribeNotifications, notificationsEnabled);
}

/** Whether notifications can be turned on; updates once a worker takes control. */
export function useNotificationsSupported(): boolean {
    return React.useSyncExternalStore(subscribeNotifications, notificationsSupported);
}

/**
 * Wires the app to the push notifications shown by the service worker: keeps
 * the push registration and the worker's last seen games and chats current, and
 * reloads when the worker reports a push while the app is visible. Clicked
 * notifications are handled in index.tsx.
 */
export function useGameNotifications(loggedIn: boolean): void {
    const enabled = useNotificationsEnabled();
    const games = useSelector(unsortedGamesSelector);
    const initialGames = React.useRef(games);
    const chatUserId = useSelector(shownChatUserIdSelector);
    const newestMessage = useSelector((state: IAppStore) =>
        chatUserId == null ? undefined : chatMessagesSelector(state, chatUserId).at(-1)?.created_at,
    );
    const dispatch = useThunkDispatch();

    // Register on login and when turned on, so the backend has this browser's
    // token and the worker has the current session. Checked again whenever the app
    // comes back to the foreground, as it can stay open for days.
    useRefresh(() => {
        if (loggedIn && enabled) {
            void registerPush().catch(() => {
                /* best effort */
            });
        }
    }, [loggedIn, enabled]);

    // Every game list the app loads becomes the worker's baseline, so a push
    // doesn't announce what the user has already seen here.
    React.useEffect(() => {
        if (enabled && games !== initialGames.current) {
            void storePushGames(games).catch(() => {
                /* best effort */
            });
        }
    }, [games, enabled]);

    // The same for the chat on screen.
    React.useEffect(() => {
        if (enabled && chatUserId != null && newestMessage) {
            void storePushChat(chatUserId, new Date(newestMessage).getTime()).catch(() => {
                /* best effort */
            });
        }
    }, [enabled, chatUserId, newestMessage]);

    React.useEffect(() => {
        if (!('serviceWorker' in navigator)) {
            return;
        }
        const serviceWorker = navigator.serviceWorker;
        let refreshTimer: ReturnType<typeof setTimeout> | undefined;
        function onMessage(event: MessageEvent) {
            const data = event.data as { type?: unknown } | null;
            if (data?.type === PUSH_REFRESH_MESSAGE) {
                clearTimeout(refreshTimer);
                refreshTimer = setTimeout(
                    () => dispatch(refreshAfterPush()),
                    PUSH_REFRESH_DELAY_MS,
                );
            }
        }
        serviceWorker.addEventListener('message', onMessage);
        return () => {
            clearTimeout(refreshTimer);
            serviceWorker.removeEventListener('message', onMessage);
        };
    }, [dispatch]);
}
