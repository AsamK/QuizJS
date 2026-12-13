import type { MagRawFetch } from './api/api-mag';
import { MAG_HOST } from './api/api-mag';
import { proxiedFetch } from './utils/utils';

const PROXY_URL = 'https://example.com/proxy.cgi';

export const QD_SERVER = {
    // The account's QuizDuel region (xx_XX). Classic QuizDuel accounts are
    // region-partitioned; the MAG login fails with the wrong locale.
    locale: 'de_DE',
};

/**
 * Transport for the modern encrypted MAG/Davinci backend (see api.ts): POST the
 * already-encrypted body through the CORS proxy (with the IV in `payload-session`
 * and the Davinci gzip/version headers) and return the raw response bytes.
 */
export function createMagFetch(): MagRawFetch {
    return async (uri, body, ivHex) => {
        const response = await proxiedFetch(PROXY_URL, {
            host: MAG_HOST,
            path: 'api/' + uri,
            body: body as BodyInit,
            headers: {
                'Content-Type': 'application/json',
                'Payload-Session': ivHex,
                'Request-Version': '2',
                'X-Davinci-Gzip-Compression': 'True',
            },
        });
        return {
            body: new Uint8Array(await response.arrayBuffer()),
            status: response.status,
        };
    };
}
