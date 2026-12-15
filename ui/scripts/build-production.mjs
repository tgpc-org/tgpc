/**
 * Production build orchestrator (Cloudflare Pages).
 *
 * The deployed frontend is the React app in ../react-ui; the SvelteKit
 * server in this directory remains the API backend (same Pages project, so
 * bindings/secrets/env are untouched). This script:
 *
 *   1. Builds the SvelteKit worker (adapter-cloudflare output).
 *   2. Builds ../react-ui (installing its deps first when absent — the
 *      Pages build only installs this directory's).
 *   3. Overlays the React build onto the adapter output and rewrites
 *      _routes.json so the worker is invoked only for /api/*; every page
 *      route is served the React shell (static index + _redirects
 *      fallback), while APIs keep running the existing server code.
 *
 * Set TGPC_SKIP_REACT_OVERLAY=1 to build the legacy SvelteKit-only output
 * (CI's hermetic ui job does this; rollback is reverting the cutover or
 * setting the same env for a deployment).
 */

import { spawnSync } from 'node:child_process';
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const uiDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repoDir = resolve(uiDir, '..');
const reactDir = join(repoDir, 'react-ui');
const outDir = join(uiDir, '.svelte-kit/cloudflare');
const reactDist = join(reactDir, 'dist');

function run(command, args, cwd) {
	const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: false });
	if (result.error) throw result.error;
	if (result.status !== 0) {
		throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status}`);
	}
}

function parseHeadersBlocks(text) {
	// Returns { star: Map<header, value>, rest: string } — the /* block's
	// headers merged in order, plus any path-specific blocks verbatim.
	const star = new Map();
	const rest = [];
	let current = null;
	for (const rawLine of text.split('\n')) {
		const line = rawLine.replace(/\r$/, '');
		if (!line.trim()) continue;
		if (line.startsWith('#')) continue;
		if (!/^\s/.test(line)) {
			current = line.trim();
			if (current !== '/*') rest.push(`\n${current}`);
			continue;
		}
		const trimmed = line.trim();
		const colon = trimmed.indexOf(':');
		if (colon === -1) continue;
		const name = trimmed.slice(0, colon).trim();
		const value = trimmed.slice(colon + 1).trim();
		if (current === '/*') star.set(name, value);
		else if (current) rest.push(`  ${name}: ${value}`);
	}
	return { star, rest: rest.join('\n') };
}

function mergeHeaders() {
	const fromUi = parseHeadersBlocks(readFileSync(join(uiDir, '_headers'), 'utf8'));
	const fromReact = parseHeadersBlocks(readFileSync(join(reactDist, '_headers'), 'utf8'));
	const star = new Map([...fromUi.star, ...fromReact.star]);
	const lines = ['/*', ...[...star].map(([k, v]) => `  ${k}: ${v}`)];
	// Path-specific rules (ui cache rules) survive verbatim after /*.
	const merged = `${lines.join('\n')}\n${fromUi.rest}${fromReact.rest}\n`;
	writeFileSync(join(outDir, '_headers'), merged);
}

function patchRoutes() {
	const path = join(outDir, '_routes.json');
	const routes = JSON.parse(readFileSync(path, 'utf8'));
	routes.include = ['/api/*'];
	const extra = ['/assets/*', '/index.html', '/mode-init.js', '/_redirects', '/_headers'];
	routes.exclude = [...new Set([...(routes.exclude ?? []), ...extra])];
	writeFileSync(path, `${JSON.stringify(routes, null, '\t')}\n`);
}

function overlayReact() {
	if (!existsSync(join(outDir, '_worker.js'))) {
		throw new Error(`adapter output missing _worker.js in ${outDir}`);
	}
	if (!existsSync(join(reactDist, 'index.html'))) {
		throw new Error(`React build missing index.html in ${reactDist}`);
	}

	// Copy the React build, then replace the adapter's _headers/_redirects
	// handling with the merged/React versions below.
	for (const entry of readdirSync(reactDist, { withFileTypes: true })) {
		if (entry.name === '_headers') continue;
		const from = join(reactDist, entry.name);
		const to = join(outDir, entry.name);
		if (entry.isDirectory()) {
			mkdirSync(to, { recursive: true });
			for (const child of readdirSync(from)) copyFileSync(join(from, child), join(to, child));
		} else {
			copyFileSync(from, to);
		}
	}

	// The adapter's 404.html must not shadow the SPA fallback.
	rmSync(join(outDir, '404.html'), { force: true });

	mergeHeaders();
	patchRoutes();

	const index = readFileSync(join(outDir, 'index.html'), 'utf8');
	if (!index.includes('id="root"') || !index.includes('/assets/')) {
		throw new Error('overlaid index.html does not look like the React build');
	}
	const routes = JSON.parse(readFileSync(join(outDir, '_routes.json'), 'utf8'));
	if (JSON.stringify(routes.include) !== JSON.stringify(['/api/*'])) {
		throw new Error('_routes.json was not narrowed to /api/*');
	}
	console.log('[build-production] React frontend overlaid; worker serves /api/* only.');
}

run('npm', ['run', 'build:ui'], uiDir);

if (process.env['TGPC_SKIP_REACT_OVERLAY'] === '1') {
	console.log('[build-production] TGPC_SKIP_REACT_OVERLAY=1 — SvelteKit-only output.');
	process.exit(0);
}

if (!existsSync(join(reactDir, 'node_modules', '.bin', 'vite'))) {
	run('npm', ['ci'], reactDir);
}
run('npm', ['run', 'build'], reactDir);
overlayReact();
