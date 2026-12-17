/**
 * Search-route query validation. The server cap must match the client's
 * validateQuery() cap: a query the UI can produce must never be rejected here.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { handle } from '../router.ts';
import type { Env } from '../env.ts';

function search(q: string, ip: string): Promise<Response> {
	return handle(
		new Request(`https://tgpc.pages.dev/api/search?q=${encodeURIComponent(q)}`, {
			headers: { 'cf-connecting-ip': ip }
		}),
		{} satisfies Env
	);
}

describe('GET /api/search query validation', () => {
	it('accepts a query at the 200-character client cap', async () => {
		const res = await search('a'.repeat(200), '198.51.100.11');
		// No credentials in this env: the route proceeds past validation and
		// fails closed as "Not configured" rather than rejecting the query.
		assert.equal(res.status, 500);
	});

	it('rejects a query past the cap, and the empty query', async () => {
		assert.equal((await search('a'.repeat(201), '198.51.100.12')).status, 400);
		assert.equal((await search('', '198.51.100.13')).status, 400);
	});
});
