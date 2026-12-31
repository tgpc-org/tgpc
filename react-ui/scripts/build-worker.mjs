/**
 * Bundles the API worker into the Pages output.
 *
 * Cloudflare Pages advanced mode runs `dist/_worker.js` for the routes listed
 * in `dist/_routes.json`. The source under `worker/` is plain TypeScript with
 * explicit `.ts` imports (so `node --test` can load the same files), and this
 * script is the only build step it needs.
 *
 * `node:crypto` stays external: the Worker runtime provides it through the
 * `nodejs_compat` compatibility flag.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'rolldown';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, 'dist');

await build({
  input: join(root, 'worker/index.ts'),
  platform: 'neutral',
  external: [/^node:/],
  resolve: { extensions: ['.ts', '.js', '.json'] },
  output: {
    format: 'esm',
    file: join(outDir, '_worker.js'),
    sourcemap: false,
    // Pages advanced mode needs one `_worker.js` file; Better Auth pulls in
    // adapter chunks, so inline them instead of emitting sibling files.
    codeSplitting: false,
  },
  logLevel: 'warn',
});

// The gate needs to see app navigations as well as API calls, so every path
// enters the Worker except immutable static assets and public feeds. Those
// exclusions keep crawler/asset traffic off the Worker invocation budget.
// Public notice/dispatch file links are `/api/*`, so they still pass through
// the gate (which deliberately lets them through without a session).
const routes = {
  version: 1,
  include: ['/*'],
  exclude: [
    '/assets/*',
    '/fonts/*',
    '/favicon.ico',
    '/favicon.svg',
    '/favicon-192.png',
    '/manifest.json',
    '/mode-init.js',
    '/notice.json',
    '/pdf.svg',
    '/robots.txt',
  ],
};
writeFileSync(join(outDir, '_routes.json'), `${JSON.stringify(routes, null, '\t')}\n`);

const worker = readFileSync(join(outDir, '_worker.js'), 'utf8');
if (!worker.includes('/api/') || !worker.includes('/api/auth')) {
  throw new Error('worker bundle does not contain the site gate and API router');
}
if (!existsSync(join(outDir, 'index.html'))) {
  throw new Error('dist/index.html is missing — run vite build before this step');
}

console.log(`[build-worker] dist/_worker.js ${(worker.length / 1024).toFixed(1)} KB, routes /* (assets excluded)`);
