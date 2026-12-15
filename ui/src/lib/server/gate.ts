/**
 * Site-wide gate path classification (used by hooks.server.ts).
 *
 * TGPC RPh Index is a PUBLIC search portal: search, notices, dispatch lists,
 * stats and health are reachable without a session (the data APIs are
 * rate-limited per IP inside their handlers). Only the admin surface needs a
 * session: the login endpoint's siblings (/api/admin/* below the login
 * route, /api/usage) and the dev /sandbox page. Everything else under /api/
 * answers 403; gated pages redirect to /admin.
 *
 * There are deliberately no public profile URLs: records open in the search
 * page's drawer, and `/rph/<reg>` plus the sitemap routes were removed. Their
 * `_routes.json` exclusion (vite.config.ts) answers those paths with a static
 * 404 without invoking a Function, so an old crawler cannot burn the daily
 * request quota again.
 *
 * Pure so it is unit-testable.
 */

const OPEN_EXACT = new Set([
	'/',
	'/admin',
	'/notice',
	'/dispatch',
	'/blocked',
	'/api/admin',
	'/api/stats',
	'/api/search',
	'/api/record',
	'/api/refine',
	'/api/notice',
	'/api/health'
]);


const OPEN_ASSETS = new Set([
	'/favicon.ico',
	'/favicon.svg',
	'/favicon-192.png',
	'/manifest.json',
	'/robots.txt'
]);

export function isOpenAsset(pathname: string): boolean {
	return pathname.startsWith('/_app/') || OPEN_ASSETS.has(pathname);
}

export type GateDecision =
	| { kind: 'open' }
	| { kind: 'api-deny' }
	| { kind: 'page-login' };

export function gatePath(pathname: string): GateDecision {
	if (OPEN_EXACT.has(pathname) || isOpenAsset(pathname)) return { kind: 'open' };
	if (pathname === '/api') {
		return { kind: 'api-deny' };
	}
	if (pathname.startsWith('/api/')) {
		// /api/dispatch/<name> serves a single dispatch PDF (binding-backed,
		// rate-limited). The bare listing endpoint /api/dispatch is open too:
		// it returns only names/sizes of those same public PDFs (the listing
		// was always public via the SSR page), shares the download route's
		// strict per-IP budget inside its handler, and exists so
		// non-SvelteKit frontends need not scrape HTML for file names.
		if (pathname.startsWith('/api/dispatch/') || pathname === '/api/dispatch') {
			return { kind: 'open' };
		}
		if (pathname.startsWith('/api/photo/')) {
			return { kind: 'open' };
		}
		if (pathname === '/api/photo') {
			return { kind: 'api-deny' };
		}
		if (pathname.startsWith('/api/notice-file/')) {
			return { kind: 'open' };
		}
		if (pathname === '/api/notice-file') {
			return { kind: 'api-deny' };
		}
		return { kind: 'api-deny' };
	}
	return { kind: 'page-login' };
}
