import { test } from 'node:test';
import assert from 'node:assert/strict';

import { formatIstTimestamp } from './dates.ts';

test('formatIstTimestamp: UTC is converted to IST and labelled', () => {
  assert.equal(formatIstTimestamp('2026-12-05T09:00:00Z'), 'SAT 05 DEC 2026 14:30:00 IST');
});

test('formatIstTimestamp: IST conversion rolls the calendar date over', () => {
  assert.equal(formatIstTimestamp('2026-12-05T20:00:00Z'), 'SUN 06 DEC 2026 01:30:00 IST');
});

test('formatIstTimestamp: explicit offsets resolve to the same instant', () => {
  assert.equal(formatIstTimestamp('2026-12-05T14:30:00+05:30'), 'SAT 05 DEC 2026 14:30:00 IST');
});

test('formatIstTimestamp: missing or unparsable values return empty', () => {
  assert.equal(formatIstTimestamp(''), '');
  assert.equal(formatIstTimestamp(null), '');
  assert.equal(formatIstTimestamp('not-a-date'), '');
});
