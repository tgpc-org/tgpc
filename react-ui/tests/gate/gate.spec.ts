import { expect, request, test, type APIRequestContext } from '@playwright/test';

/**
 * Public-portal gate contract against the deployed origin.
 *
 * Always uses a fresh context (no session cookies) so it holds regardless of
 * any local admin state. The suite is rollout-aware: before the auth gate is
 * deployed to production the old open contract is asserted; once
 * `/api/auth-config` answers on the origin, the protected/portal split is
 * asserted instead. That lets the PR check run against the previous
 * deployment without masking the new contract afterwards.
 */
test.describe('site gate (no session)', () => {
  let fresh: APIRequestContext;

  test.beforeAll(async () => {
    fresh = await request.newContext({
      baseURL: process.env.PROD_URL ?? 'https://tgpc.pages.dev',
    });
  });

  test.afterAll(async () => {
    await fresh.dispose();
  });

  async function gated(): Promise<boolean> {
    const res = await fresh.get('/api/auth-config');
    if (res.status() !== 200) return false;
    const body = (await res.json()) as { configured?: unknown };
    return typeof body?.configured === 'boolean';
  }

  // Rollout-aware: true once the deployment with public header stats is live.
  async function publicStats(): Promise<boolean> {
    const res = await fresh.get('/api/auth-config');
    if (res.status() !== 200) return false;
    const body = (await res.json()) as { publicStats?: unknown };
    return body?.publicStats === true;
  }

  test('public pages render without a session', async () => {
    if (await gated()) {
      const root = await fresh.get('/', { maxRedirects: 0 });
      expect(root.status()).toBe(302);
      expect(root.headers()['location']).toMatch(/^\/login\?next=/);
      for (const path of ['/login', '/notice']) {
        const res = await fresh.get(path, { maxRedirects: 0 });
        expect(res.status(), path).toBe(200);
      }
      const dispatch = await fresh.get('/dispatch', { maxRedirects: 0 });
      expect(dispatch.status()).toBe(200);
      return;
    }
    for (const path of ['/', '/notice', '/dispatch']) {
      expect((await fresh.get(path)).ok(), path).toBeTruthy();
    }
  });

  test('public data APIs and direct file links answer without a session', async () => {
    if (await gated()) {
      // Notices and the dispatch archive stay public so council files can be
      // shared directly.
      for (const path of ['/api/notice', '/api/dispatch']) {
        const res = await fresh.get(path);
        expect(res.status(), path).toBe(200);
        expect(Array.isArray(await res.json()), path).toBeTruthy();
      }

      // Header stats stay public; before this rollout they were gated.
      const stats = await fresh.get('/api/stats');
      if (await publicStats()) {
        expect(stats.status()).toBe(200);
      } else {
        expect(stats.status()).toBe(401);
      }

      // Direct attachment/dispatch links reach their route (404 for a missing
      // file), never the 401/403 gate.
      for (const path of [
        '/api/notice-file/does-not-exist.pdf',
        '/api/dispatch/does-not-exist.pdf',
      ]) {
        const res = await fresh.get(path);
        expect([401, 403], path).not.toContain(res.status());
      }

      // The portal data endpoints are gated.
      for (const path of [
        '/api/search',
        '/api/record',
        '/api/refine',
        '/api/health',
      ]) {
        const res = await fresh.get(path);
        expect(res.status(), path).toBe(401);
      }
      return;
    }

    // Pre-gate contract (kept for the transition window).
    for (const path of ['/api/search', '/api/record', '/api/refine']) {
      const res = await fresh.get(path);
      expect(res.status()).toBe(400);
    }
    for (const path of ['/api/stats', '/api/health']) {
      const res = await fresh.get(path);
      expect(res.status()).not.toBe(403);
    }
  });

  test('admin surface stays gated', async () => {
    const isGated = await gated();
    for (const path of [
      '/api/usage',
      '/api/admin/links',
      '/api/admin/contacts?reg=TG000001',
    ]) {
      const res = await fresh.get(path);
      expect(res.status(), path).toBe(isGated ? 401 : 403);
    }
  });

  test('login page stays reachable and /admin is not public once gated', async () => {
    if (await gated()) {
      const admin = await fresh.get('/admin', { maxRedirects: 0 });
      expect(admin.status()).toBe(302);
      expect(admin.headers()['location']).toMatch(/^\/login\?next=/);
      expect((await fresh.get('/login')).ok()).toBeTruthy();
      return;
    }
    expect((await fresh.get('/admin')).ok()).toBeTruthy();
  });
});
