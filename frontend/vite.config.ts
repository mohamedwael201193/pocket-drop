import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Vercel serves dist/404.html with status 404 for any path no rewrite matches (vercel.json rewrites list the app's
// routes only, so /assets/* misses are real 404s, never index.html). The 404 page is the app itself: its * route
// shows "Page not found".
let outDir = 'dist';
const notFoundPage = {
  name: 'pd-404', apply: 'build' as const,
  configResolved(c: { root: string; build: { outDir: string } }) { outDir = resolve(c.root, c.build.outDir); },
  closeBundle() { try { copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, '404.html')); } catch { /* no index.html: nothing to copy */ } },
};

export default defineConfig({
  plugins: [react(), notFoundPage],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        // Function form, so Vite's tiny preload helper gets its own chunk instead of being absorbed into the viem chunk
        // (with the object form the landing and the entry had to download viem just to lazy-load anything).
        manualChunks(id) {
          if (id.includes('vite/preload-helper')) return 'preload';
          if (!id.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|@remix-run\/router|scheduler)\//.test(id)) return 'react';
          if (/\/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return 'motion';
          if (/\/node_modules\/(viem)\//.test(id)) return 'viem';
          return undefined;
        },
      },
    },
  },
  test: { environment: 'node', include: ['test/**/*.test.ts'], testTimeout: 60_000 },
});
