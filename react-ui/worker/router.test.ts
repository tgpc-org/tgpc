/**
 * Router contract: method/path dispatch, 404 vs 405, dynamic segments, and the
 * security headers every API response must carry.
 *
 * Pages applies `_headers` only to static assets, so the Worker is responsible
 * for its own headers; that is asserted here rather than in a deployment test
 * so a missing header fails the unit gate.
 *
 * Run with: npm run test:unit
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Env } from './env.ts';
import { handle } from './router.ts';

function request(path: string, method = 'GET'): Request {
	return new Request(new URL(path, 'https://tgpc.pages.dev'), { method });
}

const env: Env = { ADMIN_SECRET: 'test-admin-secret' };

describe('router', () => {
	it('404s a non-API path without invoking a route', async () => {
		const res = await handle(request('/notice'), env);
		assert.equal(res.status, 404);
	});

	it('404s an unknown API path', async () => {
		const res = await handle(request('/api/nope'), env);
		assert.equal(res.status, 404);
	});

	it('405s a known path with the wrong method and lists the allowed ones', async () => {
		const res = await handle(request('/api/stats', 'POST'), env);
		assert.equal(res.status, 405);
		assert.equal(res.headers.get('allow'), 'GET');
	});

	it('treats a trailing slash as the same endpoint', async () => {
		const plain = await handle(request('/api/search'), env);
		const slashed = await handle(request('/api/search/'), env);
		assert.equal(plain.status, 400);
		assert.equal(slashed.status, 400);
	});

	it('answers HEAD with no body but the GET status and headers', async () => {
		const res = await handle(request('/api/search', 'HEAD'), env);
		assert.equal(res.status, 400);
		assert.equal(res.body, null);
		assert.equal(res.headers.get('content-security-policy')?.includes("default-src 'self'"), true);
	});

	it('decodes dynamic segments and rejects malformed encoding', async () => {
		const bad = await handle(request('/api/dispatch/evil.txt'), env);
		assert.equal(bad.status, 404);

		const malformed = await handle(request('/api/dispatch/%E0%A4%A'), env);
		assert.equal(malformed.status, 404);
	});

	it('attaches the security headers to every response it returns', async () => {
		for (const path of ['/api/search', '/api/nope', '/notice']) {
			const res = await handle(request(path), env);
			assert.equal(res.headers.get('x-content-type-options'), 'nosniff', path);
			assert.equal(res.headers.get('x-frame-options'), 'DENY', path);
			assert.equal(
				res.headers.get('strict-transport-security'),
				'max-age=31536000; includeSubDomains',
				path
			);
			assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin', path);
			assert.match(res.headers.get('content-security-policy') ?? '', /object-src 'none'/, path);
		}
	});
});
