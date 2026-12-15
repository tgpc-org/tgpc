#!/usr/bin/env node
/**
 * Bundle budget gate for the React build.
 *
 * Walks the built `dist/` output, gzips every asset the way a CDN would, and
 * fails when the payload crosses the thresholds in `budget.json`. The numbers
 * were set from the first full build and are deliberately tighter than the
 * SvelteKit app's (this build has no SSR to ship); raise with a deliberate
 * note, never to make a red build green.
 *
 * Run after `npm run build`; skips (exit 0) when there is no build output, so
 * checks stay fast on a fresh checkout. CI runs it right after build.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const outputDir = join(root, 'dist', 'assets');
const budget = JSON.parse(readFileSync(join(root, 'budget.json'), 'utf8'));

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

if (!existsSync(outputDir)) {
  console.log('bundle budget       skipped (no build output — run npm run build)');
  process.exit(0);
}

const files = walk(outputDir);
if (files.length === 0) {
  console.error('bundle budget       FAIL (build output is empty)');
  process.exit(1);
}

let js = 0;
let css = 0;
let largest = { bytes: 0, file: '' };

for (const file of files) {
  if (!file.endsWith('.js') && !file.endsWith('.css')) continue;
  const gz = gzipSync(readFileSync(file), { level: 9 }).length;
  if (file.endsWith('.js')) {
    js += gz;
    if (gz > largest.bytes) largest = { bytes: gz, file };
  } else {
    css += gz;
  }
}

const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;
const checks = [
  { label: 'js total', value: kb(js), limit: budget.jsGzipKb },
  { label: 'largest chunk', value: kb(largest.bytes), limit: budget.largestChunkGzipKb },
  { label: 'css total', value: kb(css), limit: budget.cssGzipKb },
];

let failed = false;
for (const c of checks) {
  const ok = c.value <= c.limit;
  if (!ok) failed = true;
  console.log(`  ${ok ? 'ok' : 'FAIL'}  ${c.label.padEnd(16)} ${c.value} KB gz  (limit ${c.limit} KB)`);
}
if (largest.file) console.log(`       largest: ${largest.file.split('/').pop()}`);

process.exit(failed ? 1 : 0);
