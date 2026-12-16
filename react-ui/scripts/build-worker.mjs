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
  },
  logLevel: 'warn',
});

// Only /api/* may invoke the Worker. Everything else — pages, assets,
// notice.json — is served directly by Pages, so an old crawler walking
// unknown paths costs zero invocations.
const routes = {
  version: 1,
  include: ['/api/*'],
  exclude: [],
};
writeFileSync(join(outDir, '_routes.json'), `${JSON.stringify(routes, null, '\t')}\n`);

const worker = readFileSync(join(outDir, '_worker.js'), 'utf8');
if (!worker.includes('/api/')) {
  throw new Error('worker bundle does not contain the API router');
}
if (!existsSync(join(outDir, 'index.html'))) {
  throw new Error('dist/index.html is missing — run vite build before this step');
}

console.log(`[build-worker] dist/_worker.js ${(worker.length / 1024).toFixed(1)} KB, routes /api/*`);
