import React from 'react';
import { useSelector } from 'react-redux';

import { NOTIFICATION_CLICK_MESSAGE } from '../consts';
import {
    gameNotifications,
    notificationsEnabled,
    showGameNotification,
    subscribeNotificationsEnabled,
} from '../notifications';
import { selectGame, showCreateNewGame, showProfile } from '../redux/actions/ui.actions';
import type { IGame } from '../redux/interfaces/IGame';
import { gamesSelector } from '../redux/selectors/entities.selectors';
import { useThunkDispatch } from '../redux/store';
import { loadGameList } from '../redux/thunks';

const POLL_INTERVAL_MS = 60_000;

/** Whether game notifications are on; updates when they are turned on or off. */
export function useNotificationsEnabled(): boolean {
    return React.useSyncExternalStore(subscribeNotificationsEnabled, notificationsEnabled);
}

/**
 * While notifications are on and the page is hidden, reloads the game list
 * regularly and shows a notification when an opponent played or sent an invite.
 */
export function useGameNotifications(loggedIn: boolean): void {
    const enabled = useNotificationsEnabled();
    const games = useSelector(gamesSelector);
    const dispatch = useThunkDispatch();
    // null until the first game list arrived, so its games don't count as new.
    const previousGames = React.useRef<IGame[] | null>(null);
    const initialGames = React.useRef(games);

    const openGame = React.useCallback(
        (gameId: number) => {
            dispatch(showCreateNewGame(false));
            dispatch(showProfile(false));
            dispatch(selectGame(gameId));
        },
        [dispatch],
    );

    React.useEffect(() => {
        if (games === initialGames.current) {
            return;
        }
        const before = previousGames.current;
        previousGames.current = games;
        if (before == null || !enabled || !document.hidden) {
            return;
        }
        for (const notification of gameNotifications(before, games)) {
            void showGameNotification(notification, openGame);
        }
    }, [games, enabled, openGame]);

    React.useEffect(() => {
        if (!enabled || !loggedIn) {
            return;
        }
        let timer: ReturnType<typeof setInterval> | undefined;
        function update() {
            globalThis.clearInterval(timer);
            timer = document.hidden
                ? globalThis.setInterval(() => dispatch(loadGameList()), POLL_INTERVAL_MS)
                : undefined;
        }
        update();
        document.addEventListener('visibilitychange', update);
        return () => {
            document.removeEventListener('visibilitychange', update);
            globalThis.clearInterval(timer);
        };
    }, [enabled, loggedIn, dispatch]);

    React.useEffect(() => {
        if (!('serviceWorker' in navigator)) {
            return;
        }
        const serviceWorker = navigator.serviceWorker;
        function onMessage(event: MessageEvent) {
            const data = event.data as { type?: unknown; gameId?: unknown } | null;
            if (data?.type === NOTIFICATION_CLICK_MESSAGE && typeof data.gameId === 'number') {
                openGame(data.gameId);
            }
        }
        serviceWorker.addEventListener('message', onMessage);
        return () => serviceWorker.removeEventListener('message', onMessage);
    }, [openGame]);
}
