import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * The deployed portal this build reads from in development.
 *
 * Nothing is written: every request is a GET against public endpoints, exactly
 * as a browser on the live site would make. Set `TGPC_UPSTREAM` to point at a
 * preview deployment instead.
 */
const UPSTREAM = process.env.TGPC_UPSTREAM ?? 'https://tgpc.pages.dev';

/** Endpoints the public may call, plus the two admin ones (cookie-gated). */
const PROXIED = [
  '/api/search',
  '/api/record',
  '/api/refine',
  '/api/stats',
  '/api/health',
  '/api/notice',
  '/api/photo',
  '/api/notice-file',
  '/api/admin',
  '/api/usage',
  '/api/dispatch',
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Pin IPv4: Playwright's webServer probe uses 127.0.0.1, and a bare
    // `localhost` bind can come up IPv6-only on some machines.
    host: '127.0.0.1',
    port: 5199,
    // Off by default (localhost only). Set TGPC_ALLOWED_HOSTS=1 when exposing
    // the dev server through a tunnel for a preview link — Vite otherwise
    // rejects non-local hostnames with 403.
    allowedHosts: process.env.TGPC_ALLOWED_HOSTS === '1' ? true : undefined,
    proxy: {
      // `/api/dispatch` covers both the JSON listing and per-file downloads
      // (`/api/dispatch/<file>.pdf`); Vite matches by path prefix.
      ...Object.fromEntries(
        PROXIED.map((path) => [path, { target: UPSTREAM, changeOrigin: true, secure: true }]),
      ),
    },
  },
  preview: {
    port: 5199,
  },
});
