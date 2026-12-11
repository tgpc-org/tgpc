#!/usr/bin/env node
/**
 * Bundle budget gate.
 *
 * "Fast" is only real if it is measured. This walks the built client output,
 * gzips every chunk the same way a CDN would, and fails when the payload
 * crosses the thresholds in `budget.json`.
 *
 * Run after `npm run build`; skips (exit 0) when there is no build output, so
 * `make check` stays fast on a fresh checkout. CI runs it right after build.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const outputDir = join(root, '.svelte-kit', 'output', 'client', '_app', 'immutable');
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
	{ label: 'css total', value: kb(css), limit: budget.cssGzipKb }
];

const failures = checks.filter((check) => check.value > check.limit);

for (const check of checks) {
	const over = check.value > check.limit;
	console.log(
		`  ${over ? 'FAIL' : 'ok  '} ${check.label.padEnd(14)} ${String(check.value).padStart(7)} KB gz  (limit ${check.limit} KB)`
	);
}

if (failures.length > 0) {
	if (largest.bytes > 0) {
		console.error(`\nlargest chunk: ${relative(root, largest.file)} at ${kb(largest.bytes)} KB gz`);
	}
	console.error(
		'\nBundle budget exceeded. Either drop the weight or raise the limit in ui/budget.json with a note in the PR.'
	);
	process.exit(1);
}
