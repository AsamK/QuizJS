// Repeated loading for the push handler: right after the device wakes up for a push
// the network is often not usable yet.

/**
 * The browser stops a worker that handles a push for too long, so all attempts and
 * delays together have to stay well below a minute.
 */
const ATTEMPT_TIMEOUT_MS = 7000;
const RETRY_DELAYS_MS = [1000, 4000];

function delay(milliSeconds: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, milliSeconds));
}

async function withTimeout<T>(promise: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Timeout')), ATTEMPT_TIMEOUT_MS);
    });
    try {
        return await Promise.race([promise, timeout]);
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Call `load` until it succeeds with a complete result. The last attempt decides: its
 * error is thrown, and its result is returned even if it is incomplete.
 */
export async function loadWithRetry<T>(
    load: () => Promise<T>,
    isComplete: (result: T) => boolean = () => true,
): Promise<T> {
    for (const retryDelay of RETRY_DELAYS_MS) {
        try {
            const result = await withTimeout(load());
            if (isComplete(result)) {
                return result;
            }
        } catch {
            /* try again */
        }
        await delay(retryDelay);
    }
    return withTimeout(load());
}
