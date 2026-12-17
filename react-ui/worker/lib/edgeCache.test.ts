import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { edgeCachedJson } from './edgeCache.ts';

type FakeCache = {
	match: (_key: string) => Promise<Response | undefined>;
	put: (_key: string, _response: Response) => Promise<void>;
};

function installCache(): { entries: Map<string, Response>; cache: FakeCache } {
	const entries = new Map<string, Response>();
	const cache: FakeCache = {
		async match(key) {
			return entries.get(key)?.clone();
		},
		async put(key, response) {
			entries.set(key, response.clone());
		}
	};
	(globalThis as unknown as { caches?: unknown }).caches = { default: cache };
	return { entries, cache };
}

afterEach(() => {
	delete (globalThis as unknown as { caches?: unknown }).caches;
});

test('builds on a miss and serves the cached value afterwards', async () => {
	const { entries } = installCache();
	let calls = 0;
	const build = async () => {
		calls += 1;
		return { files: ['a.pdf'] };
	};

	const first = await edgeCachedJson('list', 60, build);
	const second = await edgeCachedJson('list', 60, build);

	assert.deepEqual(first, { files: ['a.pdf'] });
	assert.deepEqual(second, { files: ['a.pdf'] });
	assert.equal(calls, 1);
	assert.equal(entries.size, 1);
});

test('rebuilds once the entry is older than the TTL', async () => {
	installCache();
	let clock = 1_000_000;
	let calls = 0;
	const build = async () => ({ n: ++calls });
	const now = () => clock;

	await edgeCachedJson('list', 60, build, now);
	clock += 59_000;
	assert.deepEqual(await edgeCachedJson('list', 60, build, now), { n: 1 });

	clock += 2_000; // 61 s total
	assert.deepEqual(await edgeCachedJson('list', 60, build, now), { n: 2 });
	assert.equal(calls, 2);
});

test('a build failure propagates and is not cached', async () => {
	installCache();
	let calls = 0;
	const build = async () => {
		calls += 1;
		if (calls === 1) throw new Error('R2 down');
		return 'ok';
	};

	await assert.rejects(() => edgeCachedJson('list', 60, build), /R2 down/);
	assert.equal(await edgeCachedJson('list', 60, build), 'ok');
	assert.equal(calls, 2);
});

test('without a Cache API every call builds', async () => {
	let calls = 0;
	const build = async () => ++calls;

	assert.equal(await edgeCachedJson('list', 60, build), 1);
	assert.equal(await edgeCachedJson('list', 60, build), 2);
});

test('an unreadable cache entry is treated as a miss', async () => {
	const { entries } = installCache();
	entries.set('list', new Response('not json'));
	let calls = 0;
	const build = async () => ++calls;

	assert.equal(await edgeCachedJson('list', 60, build), 1);
	assert.equal(calls, 1);
});
