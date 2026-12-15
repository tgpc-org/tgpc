import { describe, expect, it } from 'vitest';
import { parseDispatchName, dispatchFileUrl } from '../src/lib/dispatchNames';

describe('parseDispatchName', () => {
  it('parses a valid dispatch file name', () => {
    expect(parseDispatchName('DL02062026.pdf')).toEqual({
      d: '02', mo: '06', y: '2026',
      date: new Date(2026, 5, 2),
    });
  });

  it('accepts a same-day suffix letter', () => {
    expect(parseDispatchName('DL03062020C.pdf')).toEqual({
      d: '03', mo: '06', y: '2020',
      date: new Date(2020, 5, 3),
    });
  });

  it('rejects impossible calendar dates', () => {
    expect(parseDispatchName('DL31022026.pdf')).toBeUndefined();
  });

  it('rejects names outside the schema', () => {
    expect(parseDispatchName('dl02062026')).toBeUndefined();
    expect(parseDispatchName('../../etc/passwd.pdf')).toBeUndefined();
    expect(parseDispatchName('DL02062026.PDF')).toBeDefined(); // case-insensitive match
    expect(parseDispatchName('dl02062026.pdf')).toBeDefined(); // lowercase prefix also matches
  });

  it('exposes the public download URL', () => {
    expect(dispatchFileUrl('DL02062026.pdf')).toBe('/api/dispatch/DL02062026.pdf');
  });
});
