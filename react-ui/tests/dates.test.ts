import { describe, expect, it } from 'vitest';
import { parseDdMmYyyy } from '../src/lib/dates';
import { freshnessFromHours, STALE_HOURS } from '../src/lib/freshness';

describe('parseDdMmYyyy', () => {
  it('parses valid dates', () => {
    expect(parseDdMmYyyy('02/06/2026')).toBe('2026-06-02');
    expect(parseDdMmYyyy('1/1/2000')).toBe('2000-01-01');
  });

  it('rejects bad formats and impossible calendar dates', () => {
    expect(parseDdMmYyyy('')).toBeNull();
    expect(parseDdMmYyyy('31/02/2026')).toBeNull();
    expect(parseDdMmYyyy('02-06-2026')).toBeNull();
    expect(parseDdMmYyyy('02/13/2026')).toBeNull();
  });
});

describe('freshnessFromHours', () => {
  it('labels fresh, aging, stale thresholds', () => {
    expect(freshnessFromHours(0).state).toBe('fresh');
    expect(freshnessFromHours(35).state).toBe('fresh');
    expect(freshnessFromHours(36).state).toBe('aging');
    expect(freshnessFromHours(STALE_HOURS).state).toBe('stale');
    expect(freshnessFromHours(100).state).toBe('stale');
    expect(freshnessFromHours(null)).toEqual({ state: 'unknown', hours: 0, label: '' });
  });

  it('produces compact hour labels', () => {
    expect(freshnessFromHours(40).label).toBe('40h ago');
    expect(freshnessFromHours(100).label).toBe('4d ago');
  });
});
