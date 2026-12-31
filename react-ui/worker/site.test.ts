/**
 * Site gate tests: public file/notice exceptions, protected routes, and the
 * Better Auth + D1 flow on a real SQLite-backed D1 shim.
 *
 * Run with: npm run test:unit
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';

import type { AuthDatabase, AuthPreparedStatement, Env } from './env.ts';
import {
  handleSite,
  isAuthPath,
  isPublicApiPath,
  isPublicAssetPath,
  isPublicPagePath,
  normalizePath,
} from './site.ts';
import { isEmailAllowed } from './lib/siteAuth.ts';

const BASE = 'https://tgpc.pages.dev';
const SECRET = 'test-secret-that-is-at-least-32-characters';

type D1Result<T> = {
  results: T[];
  meta: { changes: number; last_row_id: number };
};

function makeD1(): AuthDatabase {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/0001_auth.sql', import.meta.url), 'utf8'));

  class Statement implements AuthPreparedStatement {
    private readonly sql: string;
    private readonly params: unknown[];

    constructor(sql: string, params: unknown[] = []) {
      this.sql = sql;
      this.params = params;
    }

    bind(...values: unknown[]): AuthPreparedStatement {
      return new Statement(this.sql, values);
    }

    async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
      const stmt = sqlite.prepare(this.sql);
      const returnsRows = /^\s*(select|pragma|with)\b/i.test(this.sql) || /\breturning\b/i.test(this.sql);
      if (returnsRows) {
        return {
          results: stmt.all(...(this.params as never[])) as T[],
          meta: { changes: 0, last_row_id: 0 },
        };
      }
      const info = stmt.run(...(this.params as never[]));
      return {
        results: [],
        meta: {
          changes: Number(info.changes),
          last_row_id: Number(info.lastInsertRowid),
        },
      };
    }
  }

  return {
    prepare(query: string): AuthPreparedStatement {
      return new Statement(query);
    },
    async batch<T = unknown>(statements: AuthPreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const statement of statements) {
        results.push(await statement.all<T>());
      }
      return results;
    },
    async exec(query: string): Promise<unknown> {
      sqlite.exec(query);
      return {};
    },
  };
}

function makeEnv(overrides: Partial<Env> = {}) {
  const requested: string[] = [];
  const env: Env = {
    BETTER_AUTH_SECRET: SECRET,
    BETTER_AUTH_URL: BASE,
    AUTH_ALLOWED_EMAILS: 'allowed@example.com',
    AUTH_DB: makeD1(),
    ADMIN_SECRET: 'admin-secret',
    ASSETS: {
      async fetch(request: Request): Promise<Response> {
        const path = new URL(request.url).pathname;
        requested.push(path);
        return new Response(`asset:${path}`, {
          status: 200,
          headers: { 'Content-Type': path.endsWith('.json') ? 'application/json' : 'text/html' },
        });
      },
    },
    ...overrides,
  };
  return { env, requested };
}

function req(path: string, init: RequestInit = {}): Request {
  const headers = new Headers(init.headers);
  if (!headers.has('cf-connecting-ip')) headers.set('cf-connecting-ip', '198.51.100.10');
  return new Request(BASE + path, { ...init, headers });
}

function jsonPost(path: string, body: unknown, cookie?: string): Request {
  const headers = new Headers({
    'Content-Type': 'application/json',
    Origin: BASE,
  });
  if (cookie) headers.set('Cookie', cookie);
  return req(path, { method: 'POST', headers, body: JSON.stringify(body) });
}

function sessionCookie(response: Response): string {
  const raw = response.headers.get('set-cookie') ?? '';
  assert.match(raw, /tgpc\.session_token=/);
  return raw.split(';')[0];
}

describe('site path helpers', () => {
  it('normalises trailing slashes', () => {
    assert.equal(normalizePath('/'), '/');
    assert.equal(normalizePath('/notice/'), '/notice');
    assert.equal(normalizePath('/api/search/'), '/api/search');
  });

  it('recognises auth paths without swallowing /api/auth-config', () => {
    assert.equal(isAuthPath('/api/auth'), true);
    assert.equal(isAuthPath('/api/auth/sign-in/email'), true);
    assert.equal(isAuthPath('/api/auth-config'), false);
  });

  it('keeps direct file links and public feeds open, everything else gated', () => {
    assert.equal(isPublicApiPath('/api/notice', 'GET'), true);
    assert.equal(isPublicApiPath('/api/notice', 'HEAD'), true);
    assert.equal(isPublicApiPath('/api/notice', 'POST'), false);
    assert.equal(isPublicApiPath('/api/notice-file/circular.pdf', 'GET'), true);
    assert.equal(isPublicApiPath('/api/dispatch/DL01012025.pdf', 'GET'), true);
    assert.equal(isPublicApiPath('/api/dispatch', 'GET'), true);
    assert.equal(isPublicApiPath('/api/dispatch', 'HEAD'), true);
    assert.equal(isPublicApiPath('/api/dispatch', 'POST'), false);
    assert.equal(isPublicApiPath('/api/auth-config', 'GET'), true);
    assert.equal(isPublicApiPath('/api/stats', 'GET'), true);
    assert.equal(isPublicApiPath('/api/stats', 'HEAD'), true);
    assert.equal(isPublicApiPath('/api/stats', 'POST'), false);
    assert.equal(isPublicApiPath('/api/search', 'GET'), false);
    assert.equal(isPublicApiPath('/api/health', 'GET'), false);
    assert.equal(isPublicApiPath('/api/admin/links', 'GET'), false);
  });

  it('recognises public assets and pages', () => {
    assert.equal(isPublicAssetPath('/assets/index.js'), true);
    assert.equal(isPublicAssetPath('/fonts/inter.woff2'), true);
    assert.equal(isPublicAssetPath('/favicon.ico'), true);
    assert.equal(isPublicAssetPath('/notice.json'), true);
    assert.equal(isPublicAssetPath('/index.html'), false);
    assert.equal(isPublicPagePath('/login'), true);
    assert.equal(isPublicPagePath('/notice'), true);
    assert.equal(isPublicPagePath('/dispatch'), true);
    assert.equal(isPublicPagePath('/'), false);
  });

  it('enforces exact and domain allowlist rules; empty list denies all', () => {
    const env = { AUTH_ALLOWED_EMAILS: 'A@Example.com, @staff.test, *@dept.test' } satisfies Env;
    assert.equal(isEmailAllowed('a@example.com', env), true);
    assert.equal(isEmailAllowed('person@staff.test', env), true);
    assert.equal(isEmailAllowed('person@dept.test', env), true);
    assert.equal(isEmailAllowed('person@other.test', env), false);
    assert.equal(isEmailAllowed('a@example.com', {}), false);
  });
});

describe('site gate', () => {
  it('redirects unauthenticated app routes to /login with a safe next path', async () => {
    const { env } = makeEnv();
    const root = await handleSite(req('/'), env);
    assert.equal(root.status, 302);
    assert.equal(root.headers.get('location'), '/login?next=%2F');

    const admin = await handleSite(req('/admin?tab=links'), env);
    assert.equal(admin.status, 302);
    assert.equal(admin.headers.get('location'), '/login?next=%2Fadmin%3Ftab%3Dlinks');
    assert.equal(admin.headers.get('x-content-type-options'), 'nosniff');
  });

  it('returns 401 JSON for unauthenticated protected API routes', async () => {
    const { env } = makeEnv();
    for (const path of ['/api/search?q=ramesh', '/api/admin/links', '/api/usage']) {
      const res = await handleSite(req(path), env);
      assert.equal(res.status, 401, path);
      assert.deepEqual(await res.json(), { error: 'Unauthorized' }, path);
      assert.equal(res.headers.get('cache-control'), 'no-store', path);
    }
  });

  it('keeps public pages, assets, notices and direct file links unauthenticated', async () => {
    const { env, requested } = makeEnv();
    for (const path of ['/login', '/notice', '/dispatch']) {
      const res = await handleSite(req(path), env);
      assert.equal(res.status, 200, path);
      assert.equal(await res.text(), 'asset:/index.html', path);
    }

    for (const path of ['/assets/index.js', '/notice.json', '/fonts/inter.woff2']) {
      const res = await handleSite(req(path), env);
      assert.equal(res.status, 200, path);
      assert.equal(await res.text(), `asset:${path}`, path);
    }

    const config = await handleSite(req('/api/auth-config'), env);
    assert.equal(config.status, 200);
    assert.deepEqual(await config.json(), {
      configured: true,
      googleEnabled: false,
      signUpEnabled: true,
      publicStats: true,
    });

    for (const path of ['/api/notice-file/missing.pdf', '/api/dispatch/DL01012025.pdf', '/api/dispatch', '/api/stats']) {
      const res = await handleSite(req(path), env);
      assert.notEqual(res.status, 401, path);
      assert.notEqual(res.status, 403, path);
    }

    assert.ok(requested.includes('/index.html'));
  });

  it('leaves the existing x-quota-secret path reachable for /api/usage', async () => {
    const { env } = makeEnv();
    const res = await handleSite(
      req('/api/usage', { headers: { 'x-quota-secret': 'wrong' } }),
      env
    );
    assert.equal(res.status, 403);
  });

  it('returns 503 for auth endpoints when the deployment is not configured', async () => {
    const { env } = makeEnv({ AUTH_DB: undefined });
    const res = await handleSite(req('/api/auth/get-session'), env);
    assert.equal(res.status, 503);
  });

  it('supports sign-up, session-gated access, allowlist revocation and sign-out', async () => {
    const db = makeD1();
    const { env } = makeEnv({ AUTH_DB: db });

    const signup = await handleSite(
      jsonPost('/api/auth/sign-up/email', {
        name: 'Allowed User',
        email: 'allowed@example.com',
        password: 'password123',
      }),
      env
    );
    assert.equal(signup.status, 200);
    const cookie = sessionCookie(signup);

    const page = await handleSite(req('/', { headers: { Cookie: cookie } }), env);
    assert.equal(page.status, 200);
    assert.equal(await page.text(), 'asset:/index.html');

    const api = await handleSite(req('/api/admin/links', { headers: { Cookie: cookie } }), env);
    assert.equal(api.status, 403); // passed the gate, then the separate admin gate denied it

    // Removing the address from the allowlist revokes an existing session.
    const revoked = makeEnv({
      AUTH_DB: db,
      AUTH_ALLOWED_EMAILS: 'someone-else@example.com',
    }).env;
    const denied = await handleSite(
      req('/api/admin/links', { headers: { Cookie: cookie } }),
      revoked
    );
    assert.equal(denied.status, 401);

    const signout = await handleSite(
      jsonPost('/api/auth/sign-out', {}, cookie),
      env
    );
    assert.equal(signout.status, 200);
    assert.match(signout.headers.get('set-cookie') ?? '', /tgpc\.session_token=;/);
  });

  it('rejects wrong passwords and non-allowlisted sign-ups', async () => {
    const { env } = makeEnv();

    const blocked = await handleSite(
      jsonPost('/api/auth/sign-up/email', {
        name: 'Intruder',
        email: 'not-allowed@example.com',
        password: 'password123',
      }),
      env
    );
    assert.equal(blocked.status, 403);
    assert.equal(blocked.headers.get('set-cookie'), null);
    assert.equal(((await blocked.json()) as { code?: string }).code, 'ACCESS_DENIED');

    const signup = await handleSite(
      jsonPost('/api/auth/sign-up/email', {
        name: 'Allowed User',
        email: 'allowed@example.com',
        password: 'password123',
      }),
      env
    );
    assert.equal(signup.status, 200);

    const wrong = await handleSite(
      jsonPost('/api/auth/sign-in/email', {
        email: 'allowed@example.com',
        password: 'wrong-password',
      }),
      env
    );
    assert.equal(wrong.status, 401);
    assert.equal(wrong.headers.get('set-cookie'), null);
    assert.equal(
      ((await wrong.json()) as { code?: string }).code,
      'INVALID_EMAIL_OR_PASSWORD'
    );

    const wrongMethod = await handleSite(req('/', { method: 'POST' }), env);
    assert.equal(wrongMethod.status, 405);
  });
});
