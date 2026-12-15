/**
 * Tests for the site-wide gate path classification.
 * Run with:
 *
 *   npm run test:unit
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { gatePath } from './gate.ts';

describe('gatePath', () => {
	it('leaves the login flow open', () => {
		assert.equal(gatePath('/admin').kind, 'open');
		assert.equal(gatePath('/api/admin').kind, 'open');
	});

	it('leaves inert login assets open', () => {
		assert.equal(gatePath('/_app/immutable/x.js').kind, 'open');
		assert.equal(gatePath('/favicon.svg').kind, 'open');
		assert.equal(gatePath('/manifest.json').kind, 'open');
	});

	it('leaves the public portal open without a session', () => {
		for (const p of ['/', '/notice', '/dispatch']) {
			assert.equal(gatePath(p).kind, 'open');
		}
		// The notices Atom feed is derived from public data, so it must not
		// sit behind the admin gate (readers fetch it without cookies).
		assert.equal(gatePath('/notice/feed.xml').kind, 'open');
		for (const p of [
			'/api/stats',
			'/api/search',
			'/api/record',
			'/api/refine',
			'/api/notice',
			'/api/dispatch/DL14072026.pdf',
			'/api/health'
		]) {
			assert.equal(gatePath(p).kind, 'open');
		}
		assert.equal(gatePath('/api/dispatch').kind, 'api-deny');
	});

	it('denies admin APIs and redirects gated pages', () => {
		assert.equal(gatePath('/api').kind, 'api-deny');
		assert.equal(gatePath('/api/dispatch').kind, 'api-deny');
		assert.equal(gatePath('/api/photo').kind, 'api-deny');
		assert.equal(gatePath('/api/notice-file').kind, 'api-deny');
		assert.equal(gatePath('/api/usage').kind, 'api-deny');
		// Session endpoints re-check auth themselves (defence in depth);
		// the hook denies strangers before they get there.
		assert.equal(gatePath('/api/admin/contacts').kind, 'api-deny');
		assert.equal(gatePath('/sandbox').kind, 'page-login');
	});

	it('no longer exposes direct profile or sitemap URLs', () => {
		for (const p of ['/rph/TS000097', '/rph/TG084492', '/sitemap.xml', '/sitemap/1.xml']) {
			assert.equal(gatePath(p).kind, 'page-login', p);
		}
	});

	it('does not treat lookalike paths as open', () => {
		assert.equal(gatePath('/administrator').kind, 'page-login');
		assert.equal(gatePath('/api/admin-evil').kind, 'api-deny');
		assert.equal(gatePath('/api/stats-evil').kind, 'api-deny');
		assert.equal(gatePath('/notice.json').kind, 'page-login');
	});
});
