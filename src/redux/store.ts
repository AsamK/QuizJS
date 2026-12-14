import { useDispatch } from 'react-redux';
import type { Middleware, Store } from 'redux';
import { applyMiddleware, compose, createStore } from 'redux';
import freeze from 'redux-freeze';
import { thunk } from 'redux-thunk';

import type { AppAction } from './interfaces/AppAction';
import type { IAppStore } from './interfaces/IAppStore';
import { rootReducer } from './reducers';
import type { AppThunkDispatch } from './thunks';

export function useThunkDispatch(): AppThunkDispatch {
    return useDispatch<AppThunkDispatch>();
}

export function createAppStore(): Store<IAppStore, AppAction> {
    const reduxMiddlewares: Middleware[] = [
        thunk, // lets us use dispatch() functions
    ];

    if (process.env.NODE_ENV !== 'production') {
        // Freeze redux state in development to prevent accidental modifications
        // Disabled in production to improve performance
        reduxMiddlewares.push(freeze);
    }

    // oxlint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const composeEnhancers =
        (process.env.NODE_ENV !== 'production' &&
            // oxlint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-explicit-any
            (globalThis as any).__REDUX_DEVTOOLS_EXTENSION_COMPOSE__) ||
        compose;

    return createStore(
        rootReducer,
        undefined,
        // oxlint-disable-next-line @typescript-eslint/no-unsafe-argument , @typescript-eslint/no-unsafe-call
        composeEnhancers(applyMiddleware(...reduxMiddlewares)),
    );
}
