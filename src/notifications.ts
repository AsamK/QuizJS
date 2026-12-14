import { GameState } from './api/IApiGame';
import { STORAGE_KEY_NOTIFICATIONS } from './consts';
import type { IGame } from './redux/interfaces/IGame';

/** Message posted by the service worker when one of its notifications is clicked. */
export const NOTIFICATION_CLICK_MESSAGE = 'qd-notification-click';

export interface IGameNotification {
    gameId: number;
    title: string;
    body: string;
}

const listeners = new Set<() => void>();

export function notificationsSupported(): boolean {
    return typeof Notification !== 'undefined';
}

/** Whether the user turned notifications on and the browser still allows them. */
export function notificationsEnabled(): boolean {
    return (
        notificationsSupported() &&
        Notification.permission === 'granted' &&
        localStorage.getItem(STORAGE_KEY_NOTIFICATIONS) === 'true'
    );
}

/** Subscribe to changes of notificationsEnabled(), for useSyncExternalStore. */
export function subscribeNotificationsEnabled(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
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
    return notificationsEnabled();
}

/** Notifications for what opponents did between two game lists. */
export function gameNotifications(previous: IGame[], next: IGame[]): IGameNotification[] {
    const previousGames = new Map(previous.map(game => [game.game_id, game]));
    return next.flatMap(game => {
        const before = previousGames.get(game.game_id);
        const name = game.opponent.name;
        if (game.state === GameState.REQUESTED && game.your_turn) {
            return before?.state === GameState.REQUESTED && before.your_turn
                ? []
                : [
                      {
                          gameId: game.game_id,
                          title: 'Neue Spielanfrage',
                          body: `${name} hat dich zu einem Spiel herausgefordert.`,
                      },
                  ];
        }
        if (before == null || game.opponent_answers.length <= before.opponent_answers.length) {
            return [];
        }
        return [
            {
                gameId: game.game_id,
                title: `${name} hat gespielt`,
                body:
                    game.state === GameState.FINISHED
                        ? 'Das Spiel ist beendet.'
                        : game.your_turn
                          ? 'Du bist dran.'
                          : 'Die Runde ist beendet.',
            },
        ];
    });
}

/** Shows a notification; clicking it calls onClick (also via the service worker). */
export async function showGameNotification(
    notification: IGameNotification,
    onClick: (gameId: number) => void,
): Promise<void> {
    const options: NotificationOptions = {
        body: notification.body,
        tag: `game-${notification.gameId}`,
        data: { gameId: notification.gameId },
    };
    const registration =
        'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration?.active) {
        await registration.showNotification(notification.title, options);
        return;
    }
    const shown = new Notification(notification.title, options);
    shown.addEventListener('click', () => {
        window.focus();
        shown.close();
        onClick(notification.gameId);
    });
}
