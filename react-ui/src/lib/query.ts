/**
 * URL state for each page.
 *
 * Filters live in the query string (not component state) so a result set is
 * shareable and Back restores it. Parsing is deliberately total: an unknown
 * category or a junk sort key is dropped rather than throwing, because these
 * strings come from the address bar and from links other people paste.
 */
import { isCategory, type Category } from './types.ts';
import { isIsoDate, parseDdMmYyyy } from './dates.ts';

export interface RegistryState {
  q: string;
  categories: Category[];
  name: string;
  father: string;
  rpc: string;
  gender: string;
  status: string;
  till: string;
  sort: SortKey;
  dir: 'asc' | 'desc';
}

export type SortKey = 'rank' | 'registration_number' | 'name' | 'category' | 'status' | 'validity_date';

/** Columns a reader can sort by; `rank` is the server's relevance order. */
export const SORT_KEYS: SortKey[] = [
  'registration_number',
  'name',
  'category',
  'status',
  'validity_date',
];

export const EMPTY_REGISTRY: RegistryState = {
  q: '',
  categories: [],
  name: '',
  father: '',
  rpc: '',
  gender: '',
  status: '',
  till: '',
  sort: 'rank',
  dir: 'asc',
};

const MAX_TEXT = 200;

function text(sp: URLSearchParams, key: string): string {
  return (sp.get(key) ?? '').slice(0, MAX_TEXT);
}

export function parseRegistryState(sp: URLSearchParams): RegistryState {
  const rawSort = sp.get('sort') ?? '';
  const sort = (SORT_KEYS as string[]).includes(rawSort) ? (rawSort as SortKey) : 'rank';
  // Valid-till is stored as ISO (yyyy-mm-dd) and written as `valid=` — the
  // canonical key the earlier live site used, so its deep links restore here.
  // The prototype-era `till=DD/MM/YYYY` is still accepted for old links.
  const validRaw = (sp.get('valid') ?? '').trim();
  const tillRaw = (sp.get('till') ?? '').trim();
  const till = isIsoDate(validRaw)
    ? validRaw
    : isIsoDate(tillRaw)
      ? tillRaw
      : tillRaw
        ? (parseDdMmYyyy(tillRaw) ?? '')
        : '';
  const gender = sp.get('gender') ?? '';
  const status = sp.get('status') ?? '';
  return {
    q: text(sp, 'q'),
    categories: (sp.get('cat') ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(isCategory),
    name: text(sp, 'name'),
    father: text(sp, 'father'),
    rpc: text(sp, 'rpc'),
    gender: gender === 'Male' || gender === 'Female' ? gender : '',
    status: status === 'Active' || status === 'Inactive' ? status : '',
    till,
    sort,
    dir: sp.get('dir') === 'desc' ? 'desc' : 'asc',
  };
}

/** Only non-default values are written, so the canonical URL stays short. */
export function registrySearchParams(state: RegistryState): URLSearchParams {
  const sp = new URLSearchParams();
  if (state.q.trim()) sp.set('q', state.q.trim());
  if (state.categories.length > 0) sp.set('cat', state.categories.join(','));
  if (state.name.trim()) sp.set('name', state.name.trim());
  if (state.father.trim()) sp.set('father', state.father.trim());
  if (state.rpc.trim()) sp.set('rpc', state.rpc.trim());
  if (state.gender) sp.set('gender', state.gender);
  if (state.status) sp.set('status', state.status);
  if (state.till.trim()) sp.set('valid', state.till.trim());
  if (state.sort !== EMPTY_REGISTRY.sort) {
    sp.set('sort', state.sort);
    if (state.dir === 'desc') sp.set('dir', 'desc');
  }
  return sp;
}

export interface YearQueryState {
  year: string;
  q: string;
}

export function parseYearQuery(sp: URLSearchParams): YearQueryState {
  return { year: (sp.get('year') ?? '').slice(0, 4), q: text(sp, 'q') };
}

export function yearQueryParams(state: YearQueryState): URLSearchParams {
  const sp = new URLSearchParams();
  if (state.year) sp.set('year', state.year);
  if (state.q.trim()) sp.set('q', state.q.trim());
  return sp;
}

/** Requested rows for incremental mounting; clamped so a URL cannot ask for everything. */
export const PAGE_SIZE = 50;
export function clampShown(value: number): number {
  if (!Number.isFinite(value)) return PAGE_SIZE;
  return Math.min(Math.max(Math.floor(value), PAGE_SIZE), 200);
}
