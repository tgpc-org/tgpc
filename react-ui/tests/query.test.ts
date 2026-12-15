import { describe, expect, it } from 'vitest';
import {
  parseRegistryState,
  registrySearchParams,
  clampShown,
  EMPTY_REGISTRY,
} from '../src/lib/query';

describe('parseRegistryState', () => {
  it('parses an empty URL as empty state', () => {
    expect(parseRegistryState(new URLSearchParams())).toEqual(EMPTY_REGISTRY);
  });

  it('normalises a full URL', () => {
    const sp = new URLSearchParams();
    sp.set('q', 'ramesh');
    sp.set('cat', 'BPharm');
    sp.set('name', 'ramesh');
    sp.set('father', 'ram');
    sp.set('rpc', 'TG00');
    sp.set('gender', 'Male');
    sp.set('status', 'Active');
    sp.set('till', '31/12/2028');
    sp.set('sort', 'category');
    sp.set('dir', 'desc');
    expect(parseRegistryState(sp)).toEqual({
      q: 'ramesh',
      categories: ['BPharm'],
      name: 'ramesh',
      father: 'ram',
      rpc: 'TG00',
      gender: 'Male',
      status: 'Active',
      till: '31/12/2028',
      sort: 'category',
      dir: 'desc',
    });
  });

  it('drops unknown categories and sorts', () => {
    const sp = new URLSearchParams();
    sp.set('cat', 'BPharm,XXX,BPharm,Y');
    expect(parseRegistryState(sp).categories).toEqual(['BPharm', 'BPharm']);
  });

  it('rejects a bogus sort key', () => {
    const sp = new URLSearchParams();
    sp.set('sort', 'score');
    expect(parseRegistryState(sp).sort).toBe('rank');
  });

  it('defaults direction to asc', () => {
    expect(parseRegistryState(new URLSearchParams()).dir).toBe('asc');
  });
});

describe('registrySearchParams', () => {
  it('omits defaults so the canonical URL stays short', () => {
    expect(registrySearchParams(EMPTY_REGISTRY).toString()).toBe('');
  });

  it('round-trips through parseRegistryState', () => {
    const base = parseRegistryState(new URLSearchParams('q=ramesh&cat=BPharm&sort=name&dir=desc'));
    const back = parseRegistryState(registrySearchParams(base));
    expect(back).toEqual(base);
  });

  it('clamps a bogus page size out of the URL', () => {
    expect(clampShown(-5)).toBe(50);
    expect(clampShown(100000)).toBe(200);
    expect(clampShown(NaN)).toBe(50);
    expect(clampShown(137)).toBe(137);
  });
});
