/**
 * Tests for the public response scrubbing.
 * Run with: npm run test:unit
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { withoutPhotoUrl } from './publicRow.ts';

describe('withoutPhotoUrl', () => {
	it('removes a populated photo_url', () => {
		const row = {
			registration_number: 'TS000001',
			name: 'A',
			photo_url: 'https://pub-example.r2.dev/photos/TS000001.webp'
		};
		assert.deepEqual(withoutPhotoUrl(row), {
			registration_number: 'TS000001',
			name: 'A'
		});
	});

	it('removes an empty photo_url and keeps every other field', () => {
		const row = { registration_number: 'TS000002', photo_url: null, status: 'Active' };
		assert.deepEqual(withoutPhotoUrl(row), {
			registration_number: 'TS000002',
			status: 'Active'
		});
	});

	it('does not mutate the source row', () => {
		const row = { registration_number: 'TS000003', photo_url: 'x' };
		withoutPhotoUrl(row);
		assert.equal(row.photo_url, 'x');
	});
});
