export function shuffleArray<T>(array: T[], targetIndices: number[]): typeof array {
    const n = array.length;
    if (targetIndices.length < n) {
        throw new Error('shuffleArray: targetIndices.length is lower array.length');
    }
    const result = Array.from<T>({ length: n });
    for (const [i, entry] of array.entries()) {
        result[targetIndices[i]] = entry;
    }
    return result;
}

/**
 * Get a random list of numbers, where each number is unique and in interval [0..length)
 *
 * @param length Number of elements in result array
 */
export function getRandomOrder(length: number): number[] {
    const result = Array.from<number | undefined>({ length });
    for (let i = 0; i < length; i++) {
        let j;
        do {
            j = Math.trunc(Math.random() * length);
        } while (result[j] != null);
        result[j] = i;
    }
    return result as number[];
}

export interface IProxiedRequest {
    /** The real backend host the proxy should forward to, e.g. `api.example.com`. */
    host: string;
    /** The path on that host, e.g. `api/user/quizduel/login`. */
    path: string;
    body?: BodyInit;
    /** Extra headers forwarded to the target (besides the `Target-*` routing). */
    headers?: Record<string, string>;
    method?: string;
    /**
     * Cookie to send to the target. The proxy forwards `X-Cookie` as the
     * target's `Cookie` header (browsers forbid setting `Cookie` on fetch), and
     * re-emits the target's `Set-Cookie` as `X-Set-Cookie` on the response — read
     * it back with `response.headers.get('X-Set-Cookie')`.
     */
    cookie?: string;
}

/**
 * Tunnel a cross-origin request through a CORS proxy using the
 * `Target-Host`/`Target-Path` convention (see proxy.php). Generic over the
 * target, headers and cookie so any backend transport can build on it — both the
 * MAG Davinci transport (in settings) and a cookie-based REST transport. Returns
 * the raw {@link Response}.
 */
export function proxiedFetch(proxyUrl: string, request: IProxiedRequest): Promise<Response> {
    const headers = new Headers({
        'Target-Host': request.host,
        'Target-Path': request.path,
        ...request.headers,
    });
    if (request.cookie) {
        headers.set('X-Cookie', request.cookie);
    }
    return fetch(proxyUrl, {
        body: request.body,
        headers,
        method: request.method ?? 'POST',
        mode: 'cors',
    });
}

export function debounce<P>(
    fn: (...args: P[]) => void,
    milliSeconds: number,
): (...args: P[]) => void {
    let timer: ReturnType<typeof setTimeout> | null = null;
    return (...args: P[]): void => {
        if (timer != null) {
            clearTimeout(timer);
        }
        timer = globalThis.setTimeout(() => fn(...args), milliSeconds);
    };
}
