/**
 * Dispatch listing route: a successful R2 walk is cached and remembered; a
 * later walk failure serves the last-known listing marked stale instead of an
 * empty list, and with nothing to fall back to the route answers an error.
 */

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import type { DispatchBucket, Env } from '../env.ts';
import { handle } from '../router.ts';

const ORIGIN = 'https://tgpc.pages.dev';
const FRESH_KEY = `${ORIGIN}/__edge/dispatch-list`;
const LAST_KNOWN_KEY = `${ORIGIN}/__edge/dispatch-list-last-known`;

function installCache(): Map<string, Response> {
	const entries = new Map<string, Response>();
	(globalThis as unknown as { caches?: unknown }).caches = {
		default: {
			async match(key: string) {
				return entries.get(key)?.clone();
			},
			async put(key: string, response: Response) {
				entries.set(key, response.clone());
			}
		}
	};
	return entries;
}

afterEach(() => {
	delete (globalThis as unknown as { caches?: unknown }).caches;
});

function bucketOf(objects: { key: string; size?: number }[], fail = false): DispatchBucket {
	return {
		list: async () => {
			if (fail) throw new Error('R2 listing down');
			return { objects, truncated: false };
		},
		get: async () => null
	};
}

let nextIp = 20;
function call(env: Env): Promise<Response> {
	nextIp += 1;
	return handle(
		new Request(`${ORIGIN}/api/dispatch`, {
			headers: { 'cf-connecting-ip': `198.51.100.${nextIp}` }
		}),
		env
	);
}

describe('GET /api/dispatch', () => {
	it('serves a successful listing from the R2 bucket', async () => {
		const res = await call({
			DISPATCH: bucketOf([{ key: 'dispatch/DL02062026.pdf', size: 56_000 }])
		});
		assert.equal(res.status, 200);
		assert.deepEqual(await res.json(), [{ name: 'DL02062026.pdf', size: 56_000 }]);
	});

	it('answers an error, not an empty list, when the bucket fails with no last-known listing', async () => {
		const res = await call({ DISPATCH: bucketOf([], true) });
		assert.equal(res.status, 502);
		assert.deepEqual(await res.json(), { error: 'Dispatch listing unavailable' });
	});

	it('answers 503 when the R2 binding is missing', async () => {
		const res = await call({});
		assert.equal(res.status, 503);
	});

	it('serves the last-known listing marked stale when a later walk fails', async () => {
		const entries = installCache();
		const first = await call({
			DISPATCH: bucketOf([{ key: 'dispatch/DL02062026.pdf', size: 56_000 }])
		});
		assert.equal(first.status, 200);
		assert.equal(entries.has(FRESH_KEY), true);
		assert.equal(entries.has(LAST_KNOWN_KEY), true);

		// Only the short-lived fresh entry expires; the snapshot survives.
		entries.delete(FRESH_KEY);

		const res = await call({ DISPATCH: bucketOf([], true) });
		assert.equal(res.status, 200);
		assert.deepEqual(await res.json(), [
			{ name: 'DL02062026.pdf', size: 56_000, stale: true }
		]);
		// Stale data is never written back into the fresh cache slot.
		assert.equal(entries.has(FRESH_KEY), false);
		assert.equal(res.headers.get('cache-control'), 'no-store');
	});

	it('recovers to a fresh listing once the bucket answers again', async () => {
		const entries = installCache();
		await call({ DISPATCH: bucketOf([{ key: 'dispatch/DL01012025.pdf', size: 1 }]) });
		entries.delete(FRESH_KEY);

		const stale = await call({ DISPATCH: bucketOf([], true) });
		assert.deepEqual(await stale.json(), [
			{ name: 'DL01012025.pdf', size: 1, stale: true }
		]);

		const fresh = await call({
			DISPATCH: bucketOf([{ key: 'dispatch/DL02062026.pdf', size: 2 }])
		});
		assert.deepEqual(await fresh.json(), [{ name: 'DL02062026.pdf', size: 2 }]);
		assert.equal(entries.has(FRESH_KEY), true);
	});
});
