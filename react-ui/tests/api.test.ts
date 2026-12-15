import { describe, expect, it } from 'vitest';
import {
  validateQuery,
  sortByRegistration,
  rankRecords,
} from '../src/lib/api';
import type { PharmacistRecord } from '../src/lib/types';

const rec = (reg: string, name: string): PharmacistRecord => ({
  registration_number: reg,
  name,
  father_name: null,
  category: 'BPharm',
  serial_number: 1,
  status: 'Active',
});

describe('validateQuery', () => {
  it('strips control and SQL-wildcard characters', () => {
    expect(validateQuery('ramesh')).toBe('ramesh');
    expect(validateQuery(' ram esh ')).toBe('ram esh');
    expect(validateQuery('a\tb%c(d)*')).toBe('a b c d');
    expect(validateQuery('\u001framesh')).toBe('ramesh');
    expect(validateQuery('')).toBe('');
    expect(validateQuery('x'.repeat(201))).toBe('');
  });
});

describe('sortByRegistration', () => {
  it('sorts alpha prefix then numeric', () => {
    const rows = [rec('TG02', 'B'), rec('TG01', 'A'), rec('DL03', 'C')];
    const out = sortByRegistration(rows).map((r) => r.registration_number);
    expect(out).toEqual(['DL03', 'TG01', 'TG02']);
  });
});

describe('rankRecords', () => {
  it('ranks exact matches first, then prefix, then contains', () => {
    const rows = [
      rec('TG000999', 'Ramesh Kumar'),
      rec('TG000100', 'Ramesh'),
      rec('TG000500', 'Rama Devi'),
      rec('TG000010', 'Suresh Ramesh'),
    ];
    const out = rankRecords(rows, 'ramesh').map((r) => r.registration_number);
    expect(out[0]).toBe('TG000100');
    expect(out).toContain('TG000999');
    expect(out).toContain('TG000010');
  });

  it('is stable on score ties', () => {
    const rows = [rec('TG000002', 'Zed'), rec('TG000001', 'Amy')];
    expect(rankRecords(rows, 'zzz').map((r) => r.name)).toEqual(['Amy', 'Zed']);
  });
});
