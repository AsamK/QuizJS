import React from 'react';

// Not part of the DOM types of TypeScript yet.
declare class CloseWatcher extends EventTarget {
    destroy(): void;
}

const isFirefoxForAndroid = /Android.*Firefox\//.test(navigator.userAgent);

/** `history.state` of the entry added by `ensureBackEntry`. */
const BACK_ENTRY_STATE = 'close-watcher';

let openWatchers = 0;
let isRemovingBackEntry = false;

/**
 * Firefox for Android asks the close watchers only if the page could also go back in its
 * history, otherwise the back button leaves the app. So give it an entry to go back to,
 * which all watchers share.
 */
function ensureBackEntry(): void {
    if (isFirefoxForAndroid && history.state !== BACK_ENTRY_STATE) {
        history.pushState(BACK_ENTRY_STATE, '');
    }
}

/**
 * Removes the entry added by `ensureBackEntry` if no watcher is left, so that the back
 * button doesn't need an extra press to leave the app.
 */
function removeUnusedBackEntry(): void {
    if (openWatchers > 0 || isRemovingBackEntry || history.state !== BACK_ENTRY_STATE) {
        return;
    }
    isRemovingBackEntry = true;
    globalThis.addEventListener(
        'popstate',
        () => {
            isRemovingBackEntry = false;
            // Going back is asynchronous, a watcher can have opened in the meantime.
            if (openWatchers > 0) {
                ensureBackEntry();
            }
        },
        { once: true },
    );
    history.back();
}

/**
 * Calls `onClose` when the user asks the browser to close what is open: the back button
 * or gesture on Android, Escape on desktop. Only the most recently opened watcher is asked.
 * Does nothing in browsers without `CloseWatcher`.
 *
 * A watcher fires only once, so `onClose` has to unmount or disable the caller.
 */
export function useCloseWatcher(onClose: () => void, enabled = true): void {
    const handleClose = React.useEffectEvent(onClose);

    React.useEffect(() => {
        if (!enabled || !('CloseWatcher' in globalThis)) {
            return;
        }
        ensureBackEntry();
        openWatchers++;
        const watcher = new CloseWatcher();
        watcher.addEventListener('close', () => handleClose());
        return () => {
            watcher.destroy();
            openWatchers--;
            // Later, as the page shown instead may open its own watcher right after this.
            queueMicrotask(removeUnusedBackEntry);
        };
    }, [enabled]);
}
