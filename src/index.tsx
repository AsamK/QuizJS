import 'map.prototype.tojson'; // TODO only import for development
import 'normalize.css';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

import App from './components/App';
import {
    GAME_HASH_PREFIX,
    STORAGE_KEY_COOKIE,
    STORAGE_KEY_GAME_STATE,
    STORAGE_KEY_MESSAGES,
    STORAGE_KEY_QUIZ_STATE,
} from './consts';
import './index.css';
import { initialMessages } from './redux/actions/entities.actions';
import { initialGameState, initialQuizState, selectGame } from './redux/actions/ui.actions';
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

const store = createAppStore();

if (localStorage.getItem(STORAGE_KEY_COOKIE) === null) {
    // Logged out: the next login may be a different user.
    clearUserData();
} else if (location.hash.startsWith(GAME_HASH_PREFIX)) {
    // Opened by a notification. The game shows up once the game list is loaded.
    store.dispatch(selectGame(Number(location.hash.slice(GAME_HASH_PREFIX.length))));
    // Don't open it again on a reload.
    history.replaceState(null, '', location.pathname + location.search);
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
