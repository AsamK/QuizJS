import React from 'react';

// Not part of the DOM types of TypeScript yet.
declare class CloseWatcher extends EventTarget {
    destroy(): void;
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
        const watcher = new CloseWatcher();
        watcher.addEventListener('close', () => handleClose());
        return () => watcher.destroy();
    }, [enabled]);
}
