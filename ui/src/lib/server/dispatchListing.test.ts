/**
 * Tests for the shared dispatch listing (page + JSON endpoint).
 * Run with: npm run test:unit
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listDispatchFiles, type DispatchListBucket } from './dispatchListing.ts';

interface FakeObject {
	key: string;
	size?: number;
}

function bucketOf(pages: { objects: FakeObject[]; truncated?: boolean; cursor?: string }[]): {
	bucket: DispatchListBucket;
	calls: { cursor?: string }[];
} {
	const calls: { cursor?: string }[] = [];
	const bucket: DispatchListBucket = {
		list: async ({ cursor }) => {
			calls.push({ cursor });
			const page = pages[calls.length - 1] ?? { objects: [] };
			return {
				objects: page.objects,
				truncated: page.truncated ?? false,
				cursor: page.cursor
			};
		}
	};
	return { bucket, calls };
}

describe('listDispatchFiles', () => {
	it('keeps only well-formed dispatch names, with sizes when reported', async () => {
		const { bucket } = bucketOf([
			{
				objects: [
					{ key: 'dispatch/DL02062026.pdf', size: 56_000 },
					{ key: 'dispatch/notes.txt', size: 10 },
					{ key: 'dispatch/DL31022026.pdf', size: 10 }, // schema-valid name, impossible date: listing keeps it, render layer drops the date
					{ key: 'other/DL01012026.pdf', size: 10 }, // wrong prefix
					{ key: 'dispatch/DL03062020C.pdf' } // no size reported
				]
			}
		]);

		assert.deepEqual(await listDispatchFiles(bucket), [
			{ name: 'DL02062026.pdf', size: 56_000 },
			{ name: 'DL31022026.pdf', size: 10 },
			{ name: 'DL03062020C.pdf' }
		]);
	});

	it('follows pagination cursors until the listing is complete', async () => {
		const { bucket, calls } = bucketOf([
			{ objects: [{ key: 'dispatch/DL01012026.pdf', size: 1 }], truncated: true, cursor: 'c1' },
			{ objects: [{ key: 'dispatch/DL02012026.pdf', size: 2 }] }
		]);

		const files = await listDispatchFiles(bucket);
		assert.deepEqual(
			files.map((f) => f.name),
			['DL01012026.pdf', 'DL02012026.pdf']
		);
		assert.deepEqual(
			calls.map((c) => c.cursor),
			[undefined, 'c1']
		);
	});

	it('caps the page walk so a huge bucket cannot loop forever', async () => {
		const pages = Array.from({ length: 30 }, (_, i) => ({
			objects: [{ key: `dispatch/DL${String((i % 28) + 1).padStart(2, '0')}012026.pdf`, size: 1 }],
			truncated: true,
			cursor: `c${i}`
		}));
		const { bucket, calls } = bucketOf(pages);

		const files = await listDispatchFiles(bucket);
		assert.equal(calls.length, 20);
		assert.equal(files.length, 20);
	});
});
