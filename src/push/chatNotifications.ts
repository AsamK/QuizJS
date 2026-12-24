// What the service worker shows for new chat messages. A push doesn't say that it is
// about a chat, so the chat threads are compared with when they were last updated.

import {
    magAsList,
    magChatPartner,
    magGetAllMyChatThreads,
    magGetChatThread,
    magUnreadMessages,
} from '../api/api-mag';
import type { MagRawFetch } from '../api/api-mag';
import { GameState } from '../api/IApiGame';
import type { IMagAuth } from '../api/models';
import { quoteUserName } from '../utils/userName';

import type { INotifyGameUpdate } from './gameNotifications';

/** Per opponent's user id when the chat's newest message was sent, in ms since the epoch. */
type ChatTimes = Record<string, number>;

export interface IChatNotification {
    chatThreadId: string;
    /** The game to open, where the chat is shown; `null` without a game together. */
    gameId: number | null;
    title: string;
    body: string;
}

function isRunning(game: INotifyGameUpdate): boolean {
    return game.state !== GameState.FINISHED && game.state !== GameState.GAVE_UP;
}

interface IChatNotifications {
    notifications: IChatNotification[];
    times: ChatTimes;
    /** False if the messages of a chat could not be loaded. */
    complete: boolean;
}

/**
 * Notifications for the unread messages since `previous`, and the times to compare
 * with next time. Without `previous` (no baseline yet) the current times are adopted
 * silently. `games` provide the sender's name and the game to open.
 */
export async function chatNotifications(
    fetchRaw: MagRawFetch,
    auth: IMagAuth,
    previous: ChatTimes | undefined,
    games: readonly INotifyGameUpdate[],
): Promise<IChatNotifications> {
    const times: ChatTimes = {};
    const notifications: IChatNotification[] = [];
    let complete = true;
    // A chat without a known time is new, or only other chats were shown in the app
    // so far: announce what is newer than the known messages.
    const newestKnown = Math.max(0, ...Object.values(previous ?? {}));
    const { chatThreadsStripped } = await magGetAllMyChatThreads(fetchRaw, auth);
    for (const overview of magAsList(chatThreadsStripped)) {
        const { chatThreadId } = overview;
        const partner = magChatPartner(overview, auth.userId);
        if (partner == null) {
            continue;
        }
        const updated = Number(overview.lastUpdated ?? 0);
        times[partner] = Math.max(times[partner] ?? 0, updated);
        if (previous == null) {
            continue;
        }
        const before = previous[partner] ?? newestKnown;
        if (updated <= before) {
            continue;
        }
        let messages;
        try {
            const thread = await magGetChatThread(fetchRaw, auth, chatThreadId);
            messages = magUnreadMessages(thread, auth.userId);
        } catch {
            // Try this chat again with the next push.
            times[partner] = before;
            complete = false;
            continue;
        }
        const unread = messages.filter(m => Number(m.timeStamp) > before);
        if (unread.length === 0) {
            continue;
        }
        const shared = games.filter(g => g.opponent_user_id === partner);
        const game = shared.find(isRunning) ?? shared.at(0);
        notifications.push({
            chatThreadId,
            gameId: game?.game_id ?? null,
            title: game
                ? `${quoteUserName(game.opponent.name)} hat dir geschrieben`
                : 'Neue Chatnachricht',
            body: unread.map(m => m.message).join('\n'),
        });
    }
    return { notifications, times, complete };
}
