/**
 * Registry home: URL-mirrored search state, debounced search (or explicit
 * Enter), server-side refinement and a calm results toolbar. The snapshot
 * panel is shown only before the first search so results stay close to the
 * search field.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { XIcon } from '@phosphor-icons/react';
import SearchPanel from '../components/SearchPanel';
import ResultsTable from '../components/ResultsTable';
import MobileCards from '../components/MobileCards';
import Refiners, { EMPTY_FILTERS, activeFilterCount, type AdvancedFilters } from '../components/Refiners';
import ExportButtons from '../components/ExportButtons';
import StatsStrip from '../components/StatsStrip';
import EmptyState from '../components/EmptyState';
import { hasActiveFilters, searchRecords, searchWithRefiners, type ApiFailure } from '../lib/api';
import { formatDdMmYyyy, formatDDMonYYYY, formatIstTimestamp, parseDDMonYYYY } from '../lib/dates';
import { MAX_SEARCH_RESULTS, RESULT_PAGE_SIZE, isTruncated } from '../lib/searchLimits';
import { CATEGORIES, type Category, type CategoryFilter, type PharmacistRecord } from '../lib/types';
import {
  EMPTY_REGISTRY,
  parseRegistryState,
  registrySearchParams,
  type RegistryState,
  type SortKey,
} from '../lib/query';
import { navigate, useLocation } from '../lib/router';
import type { RegistrySnapshot } from '../lib/useStats';
import type { ExportContext } from '../lib/exporters';

const APPLY_DEBOUNCE_MS = 300;
const SKELETON_WIDTHS = [92, 68, 80, 55, 74, 61, 88, 70];
const MOBILE_SKELETON_WIDTHS = [86, 72, 90, 60, 78];
const CATEGORY_FILTERS: Array<Category | 'all'> = ['all', ...CATEGORIES];
const MOBILE_SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'rank', label: 'Best match' },
  { value: 'name', label: 'Name' },
  { value: 'registration_number', label: 'RPC number' },
  { value: 'category', label: 'Category' },
  { value: 'status', label: 'Status' },
  { value: 'validity_date', label: 'Valid till' },
];

function refinersOf(state: RegistryState): AdvancedFilters {
  return {
    registration_number: state.rpc,
    name: state.name,
    father_name: state.father,
    gender: (state.gender === 'Male' || state.gender === 'Female' ? state.gender : '') as AdvancedFilters['gender'],
    status: (state.status === 'Active' || state.status === 'Inactive' ? state.status : '') as AdvancedFilters['status'],
    valid_till: state.till,
  };
}

/** Server filters for a registry state — category chips included. */
export function searchFiltersOf(state: RegistryState) {
  return {
    ...refinersOf(state),
    category: state.categories.length > 0 ? state.categories : undefined,
  };
}

function countCategories(rows: PharmacistRecord[]): Record<string, number> {
  const counts: Record<string, number> = { all: rows.length };
  for (const c of CATEGORIES) counts[c] = 0;
  for (const r of rows) counts[r.category] = (counts[r.category] || 0) + 1;
  return counts;
}

const COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function validityTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const parsed = parseDDMonYYYY(v);
  if (!parsed) return null;
  return Date.UTC(parsed.year, parsed.monthIndex, parsed.day);
}

type ColumnKey = Exclude<SortKey, 'rank'>;

function compareBy(key: ColumnKey, a: PharmacistRecord, b: PharmacistRecord): number {
  switch (key) {
    case 'registration_number':
      return COLLATOR.compare(a.registration_number, b.registration_number);
    case 'name':
      return COLLATOR.compare(a.name, b.name);
    case 'category':
      return COLLATOR.compare(a.category, b.category);
    case 'status':
      return COLLATOR.compare(a.status || '', b.status || '');
    case 'validity_date': {
      const ta = validityTime(a.validity_date);
      const tb = validityTime(b.validity_date);
      if (ta === null || tb === null) return ta === tb ? 0 : ta === null ? 1 : -1;
      return ta - tb;
    }
  }
}

function sortRows(rows: PharmacistRecord[], sort: SortKey, dir: 'asc' | 'desc'): PharmacistRecord[] {
  if (sort === 'rank') return rows;
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const cmp = compareBy(sort, a, b);
    if (sort === 'validity_date' && cmp !== 0) {
      const missingA = validityTime(a.validity_date) === null;
      const missingB = validityTime(b.validity_date) === null;
      if (missingA !== missingB) return missingA ? 1 : -1;
    }
    return sign * cmp;
  });
}

export default function Registry({ onOpen, snapshot }: { onOpen: (reg: string) => void; snapshot: RegistrySnapshot }) {
  const loc = useLocation();

  // Draft state mirrors the URL; `applied` is the debounced snapshot the
  // fetcher runs against. URL writes and applied updates land together.
  const [state, setState] = useState<RegistryState>(() =>
    parseRegistryState(new URLSearchParams(loc.search)),
  );
  const [applied, setApplied] = useState<RegistryState>(() =>
    parseRegistryState(new URLSearchParams(loc.search)),
  );
  const lastWritten = useRef<string | null>(null);

  useEffect(() => {
    const search = loc.search.replace(/^\?/, '');
    if (search === lastWritten.current) return;
    const parsed = parseRegistryState(new URLSearchParams(loc.search));
    setState(parsed);
    setApplied(parsed);
  }, [loc.search]);

  useEffect(() => {
    const qs = registrySearchParams(state).toString();
    if (qs === loc.search.replace(/^\?/, '')) {
      setApplied(state);
      return;
    }
    const timer = window.setTimeout(() => {
      setApplied(state);
      lastWritten.current = qs;
      navigate(qs ? `/?${qs}` : '/', { replace: true });
    }, APPLY_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state, loc.search]);

  const patch = useCallback((next: Partial<RegistryState>) => {
    setState((prev) => ({ ...prev, ...next }));
  }, []);

  /* ── Data ─────────────────────────────────────────────────────────────── */

  const [rows, setRows] = useState<PharmacistRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [searched, setSearched] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [scopeCounts, setScopeCounts] = useState<{
    key: string;
    counts: Record<string, number>;
  } | null>(null);

  const appliedFilters = searchFiltersOf(applied);
  const appliedFiltersActive = hasActiveFilters(appliedFilters);
  const appliedCategoryActive = applied.categories.length > 0;
  const canSearch = applied.q.trim().length >= 3 || appliedFiltersActive;
  // Chip counts describe the query + refiners scope WITHOUT the category
  // filter. A category-filtered fetch only returns that one category, so the
  // counts are remembered from the last category-less fetch for the same
  // scope and dropped when the scope moves.
  const scopeKey = JSON.stringify([
    applied.q,
    applied.rpc,
    applied.name,
    applied.father,
    applied.gender,
    applied.status,
    applied.till,
  ]);
  const requestKey = JSON.stringify([scopeKey, applied.categories.join(','), attempt]);

  useEffect(() => {
    if (!canSearch) {
      if (applied.q.trim() === '' && searched && !appliedFiltersActive) {
        setSearched(false);
        setRows([]);
        setError(null);
        setLoading(false);
      }
      return;
    }
    let cancelled = false;
    setLoading(true);
    setSearched(true);
    setError(null);
    const promise = appliedFiltersActive
      ? searchWithRefiners(applied.q, appliedFilters)
      : searchRecords(applied.q);
    promise.then((outcome) => {
      if (cancelled) return;
      setLoading(false);
      if (outcome.kind === 'ok') {
        setRows(outcome.records);
        setError(null);
        if (!appliedCategoryActive) {
          setScopeCounts({ key: scopeKey, counts: countCategories(outcome.records) });
        }
      } else {
        setRows([]);
        setError(outcome);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const writeUrlNow = useCallback((next: RegistryState) => {
    const qs = registrySearchParams(next).toString();
    lastWritten.current = qs;
    navigate(qs ? `/?${qs}` : '/', { replace: true });
  }, []);

  const doSearch = useCallback(() => {
    setApplied(state);
    setAttempt((n) => n + 1);
    writeUrlNow(state);
  }, [state, writeUrlNow]);

  const reset = useCallback(() => {
    setState(EMPTY_REGISTRY);
    setApplied(EMPTY_REGISTRY);
    setRows([]);
    setError(null);
    setSearched(false);
    setLoading(false);
    setScopeCounts(null);
    lastWritten.current = '';
    navigate('/', { replace: true });
  }, []);

  /* ── Derived view state ──────────────────────────────────────────────── */

  const draftRefiners = refinersOf(state);
  const refinersActive = activeFilterCount(draftRefiners) > 0;
  const category: CategoryFilter = (state.categories[0] as Category | undefined) ?? 'all';

  const filtered = useMemo(() => {
    let base = category === 'all' ? rows : rows.filter((r) => r.category === category);
    if (state.name.trim()) {
      const q = state.name.trim().toLowerCase();
      base = base.filter((r) => r.name.toLowerCase().includes(q));
    }
    if (state.father.trim()) {
      const q = state.father.trim().toLowerCase();
      base = base.filter((r) => (r.father_name || '').toLowerCase().includes(q));
    }
    if (state.rpc.trim()) {
      const q = state.rpc.trim().toLowerCase();
      base = base.filter((r) => r.registration_number.toLowerCase().startsWith(q));
    }
    if (state.gender) base = base.filter((r) => r.gender === state.gender);
    if (state.status) base = base.filter((r) => r.status === state.status);
    if (state.till.trim()) {
      const dbDate = formatDDMonYYYY(state.till.trim());
      if (dbDate) base = base.filter((r) => r.validity_date === dbDate);
    }
    return base;
  }, [rows, category, state.name, state.father, state.rpc, state.gender, state.status, state.till]);

  const sorted = useMemo(() => sortRows(filtered, state.sort, state.dir), [filtered, state.sort, state.dir]);
  const capped = isTruncated(rows.length);

  const categoryCounts = scopeCounts?.key === scopeKey ? scopeCounts.counts : null;

  const [visibleCount, setVisibleCount] = useState(RESULT_PAGE_SIZE);
  const [statsExpanded, setStatsExpanded] = useState(true);
  useEffect(() => {
    if (searched) setStatsExpanded(false);
  }, [searched]);
  const visibleRows = sorted.slice(0, visibleCount);
  const remaining = Math.max(0, sorted.length - visibleRows.length);

  const errorText = error
    ? error.kind === 'rate-limited'
      ? {
          title: 'Too many searches',
          detail: error.retryAfterSeconds
            ? `Please wait ${error.retryAfterSeconds} seconds, then try again.`
            : 'Please wait a minute, then try again.',
        }
      : {
          title: 'Search is unavailable',
          detail: 'The registry service did not answer. Your search was not lost — try again in a moment.',
        }
    : null;

  const announcement = loading
    ? 'Searching…'
    : errorText
      ? `${errorText.title}. ${errorText.detail}`
      : searched
        ? `${sorted.length} result${sorted.length === 1 ? '' : 's'}${capped ? ` (first ${MAX_SEARCH_RESULTS} shown)` : ''}`
        : '';

  const exportCtx = useMemo<ExportContext>(() => {
    const filters: string[] = [];
    if (category !== 'all') filters.push(`Category: ${category}`);
    if (state.rpc.trim()) filters.push(`RPC: ${state.rpc.trim()}`);
    if (state.name.trim()) filters.push(`Name: ${state.name.trim()}`);
    if (state.father.trim()) filters.push(`Father: ${state.father.trim()}`);
    if (state.gender) filters.push(`Gender: ${state.gender}`);
    if (state.status) filters.push(`Status: ${state.status}`);
    if (state.till.trim()) filters.push(`Valid Till: ${formatDdMmYyyy(state.till.trim()) || state.till.trim()}`);
    return {
      rows: sorted,
      filteredCount: sorted.length,
      totalCount: rows.length,
      isFiltered: refinersActive || category !== 'all',
      query: state.q.trim(),
      filters,
    };
  }, [sorted, rows.length, refinersActive, category, state]);

  const filterChips = [
    state.rpc.trim()
      ? { label: 'RPC', value: state.rpc.trim(), remove: () => patch({ rpc: '' }) }
      : null,
    state.name.trim()
      ? { label: 'Name', value: state.name.trim(), remove: () => patch({ name: '' }) }
      : null,
    state.father.trim()
      ? { label: 'Father', value: state.father.trim(), remove: () => patch({ father: '' }) }
      : null,
    state.gender
      ? { label: 'Gender', value: state.gender, remove: () => patch({ gender: '' }) }
      : null,
    state.status
      ? { label: 'Status', value: state.status, remove: () => patch({ status: '' }) }
      : null,
    state.till.trim()
      ? {
          label: 'Valid till',
          value: formatDdMmYyyy(state.till.trim()) || state.till.trim(),
          remove: () => patch({ till: '' }),
        }
      : null,
  ].filter((chip): chip is { label: string; value: string; remove: () => void } => chip !== null);

  /* ── Viewport + keyboard ─────────────────────────────────────────────── */

  const [isDesktop, setIsDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        el?.isContentEditable
      ) {
        return;
      }
      const input = document.getElementById('tgpc-search') as HTMLInputElement | null;
      if (input) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const onSort = (key: ColumnKey) => {
    patch({ sort: key, dir: state.sort === key && state.dir === 'asc' ? 'desc' : 'asc' });
  };

  const clearRefiners = () =>
    patch({ rpc: '', name: '', father: '', gender: '', status: '', till: '' });

  const showSkeleton = loading && (rows.length === 0 || filtered.length === 0);
  const statusDot = snapshot.freshness.state === 'stale' || snapshot.status !== 'Live' ? '#ef4444' : '#00cc66';

  return (
    <div className="space-y-3">
      <h1 className="sr-only">Search Telangana State Pharmacy Council pharmacist records by name or RPC number</h1>
      <div className="space-y-0.5">
        <p className="type-label">Registry search</p>
        <h2 className="text-xl font-bold tracking-tight text-[var(--t-ink)]">Find a registered pharmacist</h2>
        <p className="text-sm text-[var(--t-muted)]">
          Search by name, or by the RPC number exactly as printed on the registration certificate.
        </p>
      </div>

      <SearchPanel
        query={state.q}
        onQuery={(q) => patch({ q })}
        searched={searched}
        onSearch={doSearch}
        onReset={reset}
      />

      <StatsStrip
        stats={snapshot.stats}
        lastSync={formatIstTimestamp(snapshot.lastSyncIso)}
        freshnessLabel={snapshot.freshness.label}
        stale={snapshot.freshness.state === 'stale'}
        statusDot={statusDot}
        expanded={statsExpanded}
        onToggle={() => setStatsExpanded((v) => !v)}
      />

      {!searched ? (
        <div className="space-y-3 pt-1">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--t-border)] p-3.5">
              <h3 className="text-sm font-semibold text-[var(--t-ink)]">Search tips</h3>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--t-muted)]">
                <li>Enter at least 3 characters of a name, or the RPC number starting with TG.</li>
                <li>Search runs automatically; press Enter to run it immediately.</li>
                <li>Use <span className="font-semibold text-[var(--t-ink-soft)]">Filters</span> to narrow by category, status, gender or valid-till date.</li>
              </ul>
            </div>
            <div className="rounded-xl border border-[var(--t-border)] p-3.5">
              <h3 className="text-sm font-semibold text-[var(--t-ink)]">Using a result</h3>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--t-muted)]">
                <li>Open any row or card to see the profile, education, work experience and print view.</li>
                <li>Category chips narrow an existing result set without losing your query.</li>
                <li>Export the displayed set as CSV or PDF — exports respect active filters.</li>
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {searched && !errorText ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs tabular-nums text-[var(--t-muted)]">
              {sorted.length.toLocaleString('en-IN')} results
            </span>
            {capped ? (
              <span className="text-xs tabular-nums text-[var(--t-muted)]">
                · first {MAX_SEARCH_RESULTS} matches shown — narrow your search
              </span>
            ) : null}
            {rows.length > 0 ? (
              <Refiners
                value={draftRefiners}
                onChange={(next) =>
                  patch({
                    rpc: next.registration_number,
                    name: next.name,
                    father: next.father_name,
                    gender: next.gender,
                    status: next.status,
                    till: next.valid_till,
                  })
                }
                onClear={clearRefiners}
              />
            ) : null}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {!isDesktop ? (
                <div className="flex items-center gap-1">
                  <label htmlFor="mobile-sort" className="sr-only">
                    Sort results
                  </label>
                  <select
                    id="mobile-sort"
                    value={state.sort}
                    onChange={(e) => {
                      const sort = e.target.value as SortKey;
                      patch({ sort, dir: sort === 'rank' ? 'asc' : state.sort === sort ? state.dir : 'asc' });
                    }}
                    className="h-9 cursor-pointer rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2 text-xs font-medium text-[var(--t-ink)] outline-none focus:border-[#00cc66]"
                  >
                    {MOBILE_SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        Sort: {o.label}
                      </option>
                    ))}
                  </select>
                  {state.sort !== 'rank' ? (
                    <button
                      type="button"
                      onClick={() => patch({ dir: state.dir === 'asc' ? 'desc' : 'asc' })}
                      aria-label={state.dir === 'asc' ? 'Sort descending' : 'Sort ascending'}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] text-sm font-semibold text-[var(--t-ink)]"
                    >
                      {state.dir === 'asc' ? '↑' : '↓'}
                    </button>
                  ) : null}
                </div>
              ) : null}
              <ExportButtons ctx={exportCtx} />
            </div>
          </div>

          <div
            className="-mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-0.5"
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: 'var(--t-border) transparent',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {CATEGORY_FILTERS.map((cat) => {
              const on = cat === category;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => patch({ categories: cat === 'all' ? [] : [cat] })}
                  aria-pressed={on}
                  className="min-h-9 cursor-pointer whitespace-nowrap rounded-lg border-none px-3 py-1.5 text-xs font-medium transition-all sm:min-h-8"
                  style={
                    on
                      ? { background: '#00cc66', color: 'var(--t-ink)' }
                      : { background: 'var(--t-surface)', color: 'var(--t-ink-soft)' }
                  }
                >
                  {cat === 'all' ? 'All' : cat}
                  {categoryCounts ? ` (${(categoryCounts[cat] || 0).toLocaleString('en-IN')})` : ''}
                </button>
              );
            })}
          </div>

          {filterChips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="type-label">Active filters</span>
              {filterChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.remove}
                  aria-label={`Remove ${chip.label} filter: ${chip.value}`}
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-[rgba(239,68,68,0.12)]"
                  style={{
                    borderColor: 'rgba(0,204,102,0.4)',
                    background: 'rgba(0,204,102,0.08)',
                    color: 'var(--t-ink)',
                  }}
                >
                  <span className="text-[var(--t-muted)]">{chip.label}:</span>
                  {chip.value}
                  <XIcon size={12} aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearRefiners}
                className="cursor-pointer rounded px-1.5 py-1 text-xs font-semibold text-[var(--t-muted)] transition-colors hover:bg-[rgba(239,68,68,0.12)] hover:text-[var(--t-ink)]"
              >
                Clear filters
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <p id="search-status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {searched ? (
        <div>
          {errorText ? (
            <div
              role="alert"
              className="space-y-3 rounded-xl border px-4 py-10 text-center"
              style={{ borderColor: 'rgba(239,68,68,0.28)', background: 'rgba(239,68,68,0.06)' }}
            >
              <div
                className="mx-auto h-1 w-10 rounded-full"
                style={{ background: 'rgba(239,68,68,0.55)' }}
                aria-hidden="true"
              />
              <p className="text-[0.95rem] font-semibold" style={{ color: 'var(--t-ink)' }}>
                {errorText.title}
              </p>
              <p className="text-[0.8rem]" style={{ color: 'var(--t-muted)' }}>
                {errorText.detail}
              </p>
              <button
                type="button"
                onClick={doSearch}
                className="rounded-full border px-3 py-1.5 text-[0.75rem] font-semibold transition-colors hover:bg-[rgba(0,204,102,0.14)]"
                style={{ borderColor: 'rgba(0,204,102,0.35)', color: 'var(--t-ink)' }}
              >
                Try again
              </button>
            </div>
          ) : showSkeleton ? (
            <>
              <div className="space-y-2 md:hidden" aria-hidden="true">
                {[0, 1, 2].map((card) => (
                  <div
                    key={card}
                    className="space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-3)] p-3"
                  >
                    {MOBILE_SKELETON_WIDTHS.map((w, i) => (
                      <div key={i} className="h-3 animate-pulse rounded bg-[var(--t-surface)]" style={{ width: `${w}%` }} />
                    ))}
                  </div>
                ))}
              </div>
              <div className="hidden space-y-3 py-4 md:block" aria-hidden="true">
                {SKELETON_WIDTHS.map((w, i) => (
                  <div key={i} className="h-4 animate-pulse rounded bg-[var(--t-surface)]" style={{ width: `${w}%` }} />
                ))}
              </div>
            </>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={
                <>
                  No results{state.q.trim() ? ` for “${state.q.trim()}”` : ''}
                </>
              }
              detail={
                <ul className="space-y-1">
                  <li>Check the spelling, or try fewer letters</li>
                  <li>
                    Searching by RPC number starts with <span className="tabular-nums">TG…</span>
                  </li>
                  {refinersActive || category !== 'all' ? (
                    <li>Filters are active — they narrow every search</li>
                  ) : null}
                </ul>
              }
              action={
                refinersActive || category !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => patch({ ...EMPTY_FILTERS_TO_REGISTRY, categories: [] })}
                    className="rounded-full border px-3 py-1.5 text-[0.75rem] font-semibold transition-colors hover:bg-[rgba(239,68,68,0.12)]"
                    style={{ borderColor: 'rgba(239,68,68,0.35)', color: 'var(--t-ink)' }}
                  >
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div aria-busy={loading} className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              {isDesktop ? (
                <ResultsTable rows={visibleRows} sort={state.sort} dir={state.dir} onSort={onSort} onOpen={onOpen} />
              ) : (
                <MobileCards rows={visibleRows} onOpen={onOpen} />
              )}

              {remaining > 0 ? (
                <div className="flex justify-center py-3">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((v) => v + RESULT_PAGE_SIZE)}
                    className="cursor-pointer rounded-full border-none px-4 py-2.5 text-[0.75rem] font-semibold transition-colors hover:bg-[rgba(0,204,102,0.14)]"
                    style={{ background: 'var(--t-surface-3)', color: 'var(--t-ink-soft)' }}
                  >
                    Load more · {remaining.toLocaleString('en-IN')} remaining
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

const EMPTY_FILTERS_TO_REGISTRY = {
  rpc: EMPTY_FILTERS.registration_number,
  name: EMPTY_FILTERS.name,
  father: EMPTY_FILTERS.father_name,
  gender: EMPTY_FILTERS.gender,
  status: EMPTY_FILTERS.status,
  till: EMPTY_FILTERS.valid_till,
};
