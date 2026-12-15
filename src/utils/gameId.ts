/** Game ids are whole numbers from 0 up to, but not including, this limit. */
export const GAME_ID_LIMIT = 2_147_483_647;

/** The stable numeric game id the app uses for a room (its id is a UUID). */
export function gameIdOfRoom(roomId: string): number {
    let hash = 0;
    for (let i = 0; i < roomId.length; i++) {
        // Keep it a bounded non-negative integer without bitwise ops.
        hash = (hash * 31 + roomId.codePointAt(i)!) % GAME_ID_LIMIT;
    }
    return hash;
}
