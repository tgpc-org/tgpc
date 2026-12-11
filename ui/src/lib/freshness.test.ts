import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AGING_HOURS, STALE_HOURS, dataFreshness } from './freshness.ts';

const now = Date.parse('2026-12-11T12:00:00Z');
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

test('a recent sync is fresh and shows no label', () => {
	const f = dataFreshness(hoursAgo(2), now);
	assert.equal(f.state, 'fresh');
	assert.equal(f.label, '');
	assert.equal(f.hours, 2);
});

test('the aging threshold is inclusive and produces an hour label', () => {
	assert.equal(dataFreshness(hoursAgo(AGING_HOURS - 1), now).state, 'fresh');
	const aging = dataFreshness(hoursAgo(AGING_HOURS), now);
	assert.equal(aging.state, 'aging');
	assert.equal(aging.label, '36h ago');
});

test('a long gap is stale and switches to day labels', () => {
	const stale = dataFreshness(hoursAgo(STALE_HOURS), now);
	assert.equal(stale.state, 'stale');
	assert.equal(stale.label, '3d ago');

	const fiveDays = dataFreshness(hoursAgo(5 * 24), now);
	assert.equal(fiveDays.state, 'stale');
	assert.equal(fiveDays.label, '5d ago');
});

test('sub-hour ages do not claim an hour', () => {
	const fresh = dataFreshness(new Date(now - 10 * 60_000).toISOString(), now);
	assert.equal(fresh.state, 'fresh'); // fresh hides the label anyway
	assert.equal(fresh.hours, 0.2);
});

test('clock skew ahead of now is clamped to zero', () => {
	const f = dataFreshness(new Date(now + 60 * 60_000).toISOString(), now);
	assert.equal(f.state, 'fresh');
	assert.equal(f.hours, 0);
});

test('missing or unparseable timestamps are unknown, not fresh', () => {
	for (const value of [null, undefined, '', 'not-a-date']) {
		const f = dataFreshness(value, now);
		assert.equal(f.state, 'unknown');
		assert.equal(f.label, '');
	}
});
