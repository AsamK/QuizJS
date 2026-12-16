import {
    STORAGE_KEY_GAME_STATE,
    STORAGE_KEY_MESSAGES,
    STORAGE_KEY_QUIZ_STATE,
    STORAGE_KEY_TEAM_REQUEST,
} from './consts';

/** Remove the stored data that belongs to the logged in user. */
export function clearUserData(): void {
    localStorage.removeItem(STORAGE_KEY_GAME_STATE);
    localStorage.removeItem(STORAGE_KEY_QUIZ_STATE);
    localStorage.removeItem(STORAGE_KEY_MESSAGES);
    localStorage.removeItem(STORAGE_KEY_TEAM_REQUEST);
}
