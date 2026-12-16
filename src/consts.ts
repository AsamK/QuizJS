export const QUESTIONS_PER_ROUND = 3;
export const CATEGORIES_PER_ROUND = 3;

export const TIME_ELAPSED_ANSWER = 9;

export const STORAGE_KEY_COOKIE = 'qd-cookie';
export const STORAGE_KEY_SETTINGS = 'qd-settings';
export const STORAGE_KEY_NOTIFICATIONS = 'qd-notifications';
export const STORAGE_KEY_GAME_STATE = 'gameState';
export const STORAGE_KEY_QUIZ_STATE = 'quizState';
export const STORAGE_KEY_MESSAGES = 'gameMessages';
/** Id of the team the user asked to join. */
export const STORAGE_KEY_TEAM_REQUEST = 'qd-team-request';

/** Message posted by the service worker when one of its notifications is clicked. */
export const NOTIFICATION_CLICK_MESSAGE = 'qd-notification-click';

/** URL hash prefix, followed by a game id: the app opens on that game. */
export const GAME_HASH_PREFIX = '#game=';

/** Message posted by the service worker when a push arrives while the app is visible. */
export const PUSH_REFRESH_MESSAGE = 'qd-push-refresh';
