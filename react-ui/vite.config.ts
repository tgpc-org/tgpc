import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { parseDispatchListingHtml } from './src/lib/dispatchListingHtml.ts';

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
];

/**
 * Dev bridge for the dispatch listing. The real endpoint
 * (`GET /api/dispatch` in ../ui) is preferred whenever upstream serves it;
 * until that deploys, upstream answers 403 (the listing was page-server-only)
 * and the dev server falls back to scraping the rendered page so the
 * dispatch view works against real file names. Downloads
 * (`/api/dispatch/<file>.pdf`) always go through the proxy below. This shim
 * is dev-only and never bundled.
 */
function dispatchListingDevShim(): Plugin {
  return {
    name: 'tgpc-dispatch-listing-dev-shim',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/dispatch', async (req, res, next) => {
        // Prefix-mounted, so a file download arrives as '/DL01052026.pdf'.
        if (req.url && req.url !== '/' && req.url !== '') return next();
        try {
          const direct = await fetch(`${UPSTREAM}/api/dispatch`);
          if (direct.ok) {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            res.end(await direct.text());
            return;
          }
          const upstream = await fetch(`${UPSTREAM}/dispatch`, {
            headers: { accept: 'text/html' },
          });
          if (!upstream.ok) {
            res.statusCode = 502;
            res.end('[]');
            return;
          }
          const rows = parseDispatchListingHtml(await upstream.text());
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(rows));
        } catch {
          res.statusCode = 502;
          res.end('[]');
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), dispatchListingDevShim()],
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
      // `/api/dispatch/` (with the trailing slash) is the per-file download
      // route; the bare `/api/dispatch` listing is answered by the shim above.
      '/api/dispatch/': { target: UPSTREAM, changeOrigin: true, secure: true },
      ...Object.fromEntries(
        PROXIED.map((path) => [path, { target: UPSTREAM, changeOrigin: true, secure: true }]),
      ),
    },
  },
  preview: {
    port: 5199,
  },
});
