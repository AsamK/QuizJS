import type { DependencyList, EffectCallback } from 'react';
import React from 'react';

/**
 * Keyboard handler for an element with `role="button"`: Enter and Space activate it,
 * like a native button.
 */
export function activateOnKey(onActivate: () => void): React.KeyboardEventHandler {
    return event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onActivate();
        }
    };
}

/**
 * The effect will be called when deps have changed (determined by useEffect hook)
 * and when the page visibility changes to visible.
 * The optional cleanup function that can be returned by the effect will be called
 * when deps have changed or when the page visibility changes to hidden.
 */
export function useRefresh(effect: EffectCallback, deps?: DependencyList): void {
    React.useEffect(() => {
        let userCleanup: ReturnType<EffectCallback>;
        function handleVisibilityChange(): void {
            // Also when visible: the effect already ran if we mounted while hidden.
            if (userCleanup) {
                userCleanup();
                userCleanup = undefined;
            }
            if (!document.hidden) {
                userCleanup = effect();
            }
        }

        function cleanUp(): void {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            if (userCleanup) {
                userCleanup();
                userCleanup = undefined;
            }
        }

        userCleanup = effect();
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return cleanUp;
        // oxlint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
}
