import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
    // Relative asset URLs, so dist/ can be served from any sub path.
    base: './',
    server: {
        port: 8080,
    },
    build: {
        // The lazily loaded avatar data chunk is ~550 kB.
        chunkSizeWarningLimit: 600,
    },
    plugins: [
        react(),
        VitePWA({
            // Custom service worker in src/sw.ts, the precache manifest is injected as self.__WB_MANIFEST.
            strategies: 'injectManifest',
            srcDir: 'src',
            filename: 'sw.ts',
            // The service worker is registered in src/index.tsx and the web manifest lives in public/.
            injectRegister: false,
            manifest: false,
            injectManifest: {
                globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
                // The avatar data chunk is larger than workbox's 2 MiB default.
                maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
            },
        }),
        mode === 'analyze' &&
            visualizer({ filename: 'dist/stats.html', open: true, gzipSize: true }),
    ],
}));
