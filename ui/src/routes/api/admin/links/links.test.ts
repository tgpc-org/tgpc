/**
 * Tests for the session-gated admin links endpoint.
 *
 * The link groups (including credential-bearing URLs) must be served only
 * to a valid admin session and must fail closed when unconfigured.
 * Run with: npm run test:unit
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SESSION_COOKIE, createSession } from '#lib/server/auth.ts';
import { GET } from './+server.ts';

const SECRET = 'test-admin-secret';

function event(cookie: string | undefined, env: Record<string, string>) {
	return {
		cookies: {
			get: (name: string) => (name === SESSION_COOKIE ? cookie : undefined)
		},
		platform: { env }
	} as unknown as Parameters<typeof GET>[0];
}

describe('GET /api/admin/links', () => {
	it('rejects requests without a session cookie', async () => {
		const res = await GET(event(undefined, { ADMIN_SECRET: SECRET }));
		assert.equal(res.status, 403);
	});

	it('rejects a forged session token', async () => {
		const res = await GET(event('forged.token.here', { ADMIN_SECRET: SECRET }));
		assert.equal(res.status, 403);
	});

	it('fails closed when the admin secret is not configured', async () => {
		const token = await createSession(SECRET);
		const res = await GET(event(token, {}));
		assert.equal(res.status, 403);
	});

	it('serves the groups to a valid session', async () => {
		const token = await createSession(SECRET);
		const res = await GET(event(token, { ADMIN_SECRET: SECRET }));
		assert.equal(res.status, 200);

		const body = (await res.json()) as { groups: { name: string; items: { url: string }[] }[] };
		assert.ok(Array.isArray(body.groups) && body.groups.length > 0);
		assert.equal(body.groups[0].name, 'Search & Profile');
		// No env override: the credential-bearing URL stays a placeholder,
		// never a live token (adminLinks.ts security note).
		const pharmacist = body.groups[0].items.find((i) => i.url.includes('viewpharmacist'));
		assert.ok(pharmacist?.url.includes('REFERENCEID-HERE'));
	});

	it('reads the credential-bearing URLs from platform env, server-side only', async () => {
		const token = await createSession(SECRET);
		const res = await GET(
			event(token, {
				ADMIN_SECRET: SECRET,
				ADMIN_LINK_PHARMACIST_URL: 'https://example.test/pharmacist?ref=SECRET-REF'
			})
		);
		assert.equal(res.status, 200);
		const body = (await res.json()) as { groups: { items: { url: string }[] }[] };
		const urls = body.groups.flatMap((g) => g.items.map((i) => i.url));
		assert.ok(urls.includes('https://example.test/pharmacist?ref=SECRET-REF'));
	});
});
