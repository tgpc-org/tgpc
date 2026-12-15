import { describe, expect, it } from 'vitest';
import { buildCsv, safeFilename, type ExportContext } from '../src/lib/exporters';

const base: ExportContext = {
  rows: [
    { registration_number: 'TG000001', name: 'O\'Brien', father_name: 'Father', gender: 'Male', category: 'BPharm', validity_date: '31-Dec-2028', status: 'Active' },
  ],
  filteredCount: 1,
  totalCount: 92173,
  isFiltered: true,
  query: 'ramesh',
  filters: ['Category: BPharm'],
};

describe('buildCsv', () => {
  it('escapes quotes and wraps every cell', () => {
    const csv = buildCsv(base);
    expect(csv).toContain('# Results: 1 of 92,173 (filtered) | Filters: Category: BPharm');
    expect(csv).toContain('"TG000001"');
    expect(csv).toContain('"O\'Brien"');
    expect(csv).toContain('RPC NUMBER');
  });

  it('doubles embedded double-quotes', () => {
    const quoted: ExportContext = { ...base, rows: [{ ...base.rows[0], name: 'Say "hi"' }] };
    expect(buildCsv(quoted)).toContain('"Say ""hi"""');
  });

  it('flattens CR/LF in the query header so it cannot split comment rows', () => {
    const bad: ExportContext = { ...base, query: 'ramesh\r\n# injected' };
    const csv = buildCsv(bad);
    expect(csv.split('\n')).toHaveLength(4); // title + counts + header + 1 data row
    expect(csv.split('\n')[0]).toContain('ramesh # injected');
  });

  it('mirrors the live exporter: CR/LF in a DB name is not stripped', () => {
    // Both implementations only clean the query header; row values come from
    // the council database. Documented here so the parity is deliberate.
    const bad: ExportContext = { ...base, rows: [{ ...base.rows[0], name: 'a\r\nb' }] };
    expect(buildCsv(bad).split('\n')).toHaveLength(5);
  });

  it('prepends a quote to formula-starting cells', () => {
    const formula: ExportContext = { ...base, rows: [{ ...base.rows[0], name: '=cmd|x' }] };
    const csv = buildCsv(formula);
    expect(csv).toContain('"\'=cmd|x"');
  });
});

describe('safeFilename', () => {
  it('flattens slashes and drops dangerous characters', () => {
    expect(safeFilename('a/b<c>d:e')).toBe('abcde');
    expect(safeFilename('')).toBe('all');
    expect(safeFilename('x'.repeat(100))).toHaveLength(60);
  });
});
