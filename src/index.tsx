import 'map.prototype.tojson'; // TODO only import for development
import 'normalize.css';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

import App from './components/App';
import {
    NOTIFICATION_CLICK_MESSAGE,
    STORAGE_KEY_COOKIE,
    STORAGE_KEY_GAME_STATE,
    STORAGE_KEY_MESSAGES,
    STORAGE_KEY_QUIZ_STATE,
} from './consts';
import './index.css';
import { notificationActionFromHash } from './push/notificationAction';
import type { NotificationAction } from './push/notificationAction';
import { pushDbDelete, pushDbGet } from './push/pushDb';
import { initialMessages } from './redux/actions/entities.actions';
import {
    initialGameState,
    initialQuizState,
    selectGame,
    showCreateNewGame,
    showProfile,
} from './redux/actions/ui.actions';
import type { IGameState, IQuizState } from './redux/interfaces/IAppStore';
import type { IMessage } from './redux/interfaces/IMessage';
import { createAppStore } from './redux/store';
import { clearUserData } from './userData';

if (import.meta.env.PROD) {
    let serviceWorkerRegistered = false;
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker
                .register('sw.js')
                .then(reg => {
                    serviceWorkerRegistered = true;
                    reg.addEventListener('updatefound', () => {
                        console.info('[SW] Update found');
                        const newSW = reg.installing;
                        newSW?.addEventListener('statechange', () => {
                            if (newSW?.state === 'installed') {
                                console.info('[SW] Reloading to update');
                                globalThis.location.reload();
                            }
                        });
                    });
                })
                .catch(() => {
                    // Failed to register service worker, maybe blocked by user agent
                    serviceWorkerRegistered = false;
                });
        });

        document.addEventListener('visibilitychange', async () => {
            if (serviceWorkerRegistered && !document.hidden) {
                void (await navigator.serviceWorker.getRegistration())?.update();
            }
        });
    }
}

/** Ignore an older click: the user has since started the app for something else. */
const NOTIFICATION_CLICK_MAX_AGE_MS = 30_000;

const store = createAppStore();

// A clicked notification can open the app and message it while it still loads. The
// browser holds such messages only until DOMContentLoaded, so listen here: an effect
// in a component would run too late.
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
        const data = event.data as { type?: unknown; action?: NotificationAction } | null;
        if (data?.type === NOTIFICATION_CLICK_MESSAGE && data.action) {
            forgetClickedNotification();
            runNotificationAction(data.action);
        }
    });
}

function runNotificationAction(action: NotificationAction): void {
    switch (action.type) {
        case 'game':
            // The game shows up once the game list is loaded.
            store.dispatch(showCreateNewGame(false));
            store.dispatch(showProfile(false));
            store.dispatch(selectGame(action.gameId));
            break;
    }
}

/** Don't run the stored action again on the next start. */
function forgetClickedNotification(): void {
    void pushDbDelete('clickedNotification').catch(() => {
        /* best effort */
    });
}

/** Runs the action of a notification that was clicked while the app wasn't running. */
async function runActionClickedBeforeStart(): Promise<void> {
    try {
        const clicked = await pushDbGet('clickedNotification');
        if (clicked && Date.now() - clicked.clickedAt < NOTIFICATION_CLICK_MAX_AGE_MS) {
            forgetClickedNotification();
            runNotificationAction(clicked.action);
        }
    } catch {
        // best effort
    }
}

const hashAction = notificationActionFromHash(location.hash);
if (localStorage.getItem(STORAGE_KEY_COOKIE) === null) {
    // Logged out: the next login may be a different user.
    clearUserData();
} else if (hashAction) {
    // Opened by a notification.
    // Leave the stored click alone: this can be a browser tab that Firefox for Android
    // opened in addition to the installed app, which still needs it.
    runNotificationAction(hashAction);
    // Don't run it again on a reload.
    history.replaceState(null, '', location.pathname + location.search);
} else {
    // oxlint-disable-next-line unicorn/prefer-top-level-await Don't hold up the first render for this.
    void runActionClickedBeforeStart();
}

const gameStateString = localStorage.getItem(STORAGE_KEY_GAME_STATE);
if (gameStateString !== null) {
    const gameStates = JSON.parse(gameStateString) as [[number, IGameState]];
    store.dispatch(initialGameState(gameStates));
}

const quizStateString = localStorage.getItem(STORAGE_KEY_QUIZ_STATE);
if (quizStateString !== null) {
    const quizStates = JSON.parse(quizStateString) as [[string, IQuizState]];
    store.dispatch(initialQuizState(quizStates));
}

const messagesString = localStorage.getItem(STORAGE_KEY_MESSAGES);
if (messagesString !== null) {
    const messages = JSON.parse(messagesString) as IMessage[];
    store.dispatch(initialMessages(messages));
}

store.subscribe(
    (() => {
        let previousState = store.getState().ui.gameState;
        return () => {
            const newState = store.getState().ui.gameState;
            if (previousState !== newState) {
                localStorage.setItem(
                    STORAGE_KEY_GAME_STATE,
                    JSON.stringify(Array.from(newState.entries())),
                );
                previousState = newState;
            }
        };
    })(),
);

store.subscribe(
    (() => {
        let previousState = store.getState().entities.messages;
        return () => {
            const newState = store.getState().entities.messages;
            if (previousState !== newState) {
                localStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(newState));
                previousState = newState;
            }
        };
    })(),
);

store.subscribe(
    (() => {
        let previousState = store.getState().ui.quizState;
        return () => {
            const newState = store.getState().ui.quizState;
            if (previousState !== newState) {
                localStorage.setItem(
                    STORAGE_KEY_QUIZ_STATE,
                    JSON.stringify(Array.from(newState.entries())),
                );
                previousState = newState;
            }
        };
    })(),
);

const ReduxApp = () => (
    <Provider store={store}>
        <App />
    </Provider>
);

const content = document.getElementById('content');
if (!content) {
    throw new Error('Missing root element #content');
}
createRoot(content).render(<ReduxApp />);
