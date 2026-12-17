// What a click on a notification does in the app. The service worker attaches an action
// to each notification and hands it to the page when the notification is clicked.

const GAME_HASH_PREFIX = '#game=';

/** Open a game. */
interface IOpenGameAction {
    type: 'game';
    gameId: number;
}

/** A new action also needs its URL hash below and its handling in index.tsx. */
export type NotificationAction = IOpenGameAction;

/** The URL hash that makes the app run `action` when it starts. */
export function notificationActionToHash(action: NotificationAction): string {
    switch (action.type) {
        case 'game':
            return GAME_HASH_PREFIX + action.gameId;
    }
}

/** The action in a URL hash made by `notificationActionToHash`, `null` for any other hash. */
export function notificationActionFromHash(hash: string): NotificationAction | null {
    if (hash.startsWith(GAME_HASH_PREFIX)) {
        return { type: 'game', gameId: Number(hash.slice(GAME_HASH_PREFIX.length)) };
    }
    return null;
}
