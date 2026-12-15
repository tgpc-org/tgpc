import { expect, request, test } from '@playwright/test';
import { isLocalTarget, skipIfGatedUnauthed, targetBaseURL } from './helpers.ts';

test.beforeEach(() => {
	skipIfGatedUnauthed();
});

test('homepage shell: title, landmarks, search box', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle('TGPC RPh Index');
	await expect(page.locator('h1')).toHaveCount(1);
	await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeAttached();
	const search = page.locator('#tgpc-search');
	await expect(search).toBeVisible();
	await expect(page.locator('label[for="tgpc-search"]')).toBeAttached();
});

test('search flow resolves to results or empty state', async ({ page }) => {
	await page.goto('/');
	await page.locator('#tgpc-search').fill('ram');
	await page.getByRole('button', { name: 'SEARCH' }).click();
	const table = page.locator('table');
	const empty = page.getByText('No results', { exact: true });
	await expect(table.or(empty)).toBeVisible({ timeout: 30_000 });
});

test('input typed before hydration survives and enables SEARCH', async ({ page }) => {
	// Regression guard: a template or dependency change once wiped any input
	// typed during boot (hydration re-rendered the field from empty state),
	// silently killing every test that fills before the app is ready — and
	// every real user who beats hydration to the keyboard.
	//
	// The race is load-dependent (on an idle machine hydration usually wins),
	// so it is forced here: JS modules get 400ms of artificial latency and
	// goto resolves at 'commit' (HTML streamed, modules still in flight),
	// making fill() land pre-hydration deterministically. Hydration must
	// preserve the user's typing; the SEARCH button existing afterwards
	// proves hydrated state holds the query.
	await page.route(/\.js(\?|$)/, async (route) => {
		await new Promise((r) => setTimeout(r, 400));
		await route.continue();
	});
	await page.goto('/', { waitUntil: 'commit' });
	await page.locator('#tgpc-search').fill('ram');
	await expect(page.locator('#tgpc-search')).toHaveValue('ram', { timeout: 30_000 });
	await expect(page.getByRole('button', { name: 'SEARCH' })).toBeVisible({ timeout: 30_000 });
});

test('homepage empty state shows a way in before first search', async ({ page }) => {
	await page.goto('/');
	// First visit must not be a blank page: the empty state offers a way in.
	await expect(
		page.getByRole('heading', { name: /find a registered pharmacist/i })
	).toBeVisible();
	await expect(
		page.getByText(/search the registry by name, or by the rpc number/i)
	).toBeVisible();
	await expect(page.locator('#tgpc-search')).toBeVisible();
});

test('notice page renders index', async ({ page }) => {
	await page.goto('/notice');
	await expect(page).toHaveTitle(/Notices/);
	await expect(page.locator('h1')).toHaveCount(1);
	await expect(page.locator('#notice-search')).toBeVisible();
});

test('dispatch page renders index', async ({ page }) => {
	await page.goto('/dispatch');
	await expect(page).toHaveTitle(/Dispatch List/);
	await expect(page.locator('h1')).toHaveCount(1);
	await expect(page.locator('#dispatch-search')).toBeVisible();
});

test('notices Atom feed is public and valid', async ({ request }) => {
	// The feed is derived from public notices, so the admin gate must let it
	// through (it is an exact-match path list — a miss redirects to /admin)
	// and the response must parse as a feed, not just be 200.
	const res = await request.get('/notice/feed.xml');
	expect(res.status()).toBe(200);
	expect(res.headers()['content-type']).toContain('application/atom+xml');

	const body = await res.text();
	expect(body).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
	expect(body).toContain('<link rel="self" href=');
	expect(body.trimEnd().endsWith('</feed>')).toBe(true);
});

test('direct profile URLs are no longer served', async ({ request, page }) => {
	// A record opens in the search page's drawer; `/rph/<reg>` was removed and
	// is excluded from Functions in vite.config.ts, so Pages answers a static
	// 404 instead of rendering a profile page (or spending an invocation).
	const res = await request.get('/rph/TG084492');
	expect(res.status()).toBe(404);

	await page.goto('/');
	expect(await page.content()).not.toContain('/rph/');
});

test('usage API stays locked', async () => {
	// Local dev has no platform secret, so the handler answers 500 there
	// instead of 403 — the locked posture is a prod assertion.
	test.skip(isLocalTarget(), 'needs a configured admin secret (prod)');
	// Fresh context: the shared `request` fixture carries the admin session
	// when E2E_ADMIN_SECRET is set, which would legitimately return 200.
	const fresh = await request.newContext({ baseURL: targetBaseURL() });
	try {
		const res = await fresh.get('/api/usage');
		expect(res.status()).toBe(403);
	} finally {
		await fresh.dispose();
	}
});

test('health API contract', async ({ request }) => {
	test.skip(isLocalTarget(), 'needs Supabase credentials (prod)');
	const res = await request.get('/api/health');
	expect(res.ok()).toBeTruthy();
	const body = await res.json();
	expect(['ok', 'degraded']).toContain(body.status);
	expect(body.checks?.supabase?.status).toBe('ok');

	// Freshness is deliberately NOT asserted here. The sync pipeline is
	// workflow_dispatch-only (there is no cron in .github/workflows), so the age
	// of the data is an operational condition, not a property of the code being
	// pushed — freshness is the operator's job via the daily manual `make scrape`.
	// The endpoint reports last_sync.status 'stale' past 48h and overall 'degraded'.
	expect(['ok', 'stale']).toContain(body.checks?.last_sync?.status);
	expect(typeof body.checks?.last_sync?.hours_ago).toBe('number');
});
