/**
 * Registry home: URL-mirrored search state, debounced search (or explicit
 * Enter), server-side refinement, a registry snapshot that collapses once
 * results are shown, and a data-focused results workspace.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckIcon,
  IdentificationCardIcon,
  MagnifyingGlassIcon,
  SlidersHorizontalIcon,
  XIcon,
} from '@phosphor-icons/react';
import SearchPanel from '../components/SearchPanel';
import ResultsTable from '../components/ResultsTable';
import MobileCards from '../components/MobileCards';
import Refiners, { EMPTY_FILTERS, activeFilterCount, type AdvancedFilters } from '../components/Refiners';
import ExportButtons from '../components/ExportButtons';
import StatsStrip from '../components/StatsStrip';
import EmptyState from '../components/EmptyState';
import { hasActiveFilters, searchRecords, searchWithRefiners, type ApiFailure } from '../lib/api';
import { CATEGORY_COLORS } from '../lib/colors';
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
const STEPS = [
  {
    n: '01',
    icon: <MagnifyingGlassIcon size={16} aria-hidden="true" />,
    title: 'Search by name or RPC number',
    body: 'Type at least 3 characters of a name, or the RPC number exactly as printed on the certificate (starts with TG). Press Enter to search immediately.',
  },
  {
    n: '02',
    icon: <SlidersHorizontalIcon size={16} aria-hidden="true" />,
    title: 'Refine and narrow results',
    body: 'Use category tabs, status or gender filters and the valid-till date picker to narrow the result set. Filters stay in the URL, so results are shareable.',
  },
  {
    n: '03',
    icon: <IdentificationCardIcon size={16} aria-hidden="true" />,
    title: 'Open a profile or export',
    body: 'Select any row to open the full profile with education, work experience and contact details, or export the current set as CSV or PDF.',
  },
];
const PROFILE_ITEMS = [
  'Registration number, category and current status',
  'Validity date and council serial number',
  'Education history and work experience',
  'Father name, gender and print-ready summary',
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
    setStatsExpanded(!searched);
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
  const statusDot = snapshot.freshness.state === 'stale' || snapshot.status !== 'Live' ? '#d92d20' : '#067647';

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero / search header */}
      <section className="relative">
        {!searched ? (
          <div className="bg-grid pointer-events-none absolute inset-x-[-1rem] -top-8 h-[340px] sm:inset-x-[-2rem]" aria-hidden="true" />
        ) : null}
        <div
          className={`relative ${
            searched ? 'space-y-4' : 'mx-auto max-w-4xl space-y-5 text-center'
          }`}
        >
          {!searched ? (
            <>
              <div className="flex justify-center">
                <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.72rem] font-semibold text-[var(--t-ink-soft)] shadow-[var(--t-shadow-xs)]"
                  style={{ background: 'var(--t-card)', borderColor: 'var(--t-border)' }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: '#00cc66' }} aria-hidden="true" />
                  Telangana State Pharmacy Council · Public registry index
                </span>
              </div>
              <h1 className="mx-auto max-w-4xl text-balance font-display text-[2rem] font-bold leading-[1.08] tracking-tight text-[var(--t-ink)] sm:text-[2.75rem] lg:text-[3.1rem]">
                Search the Telangana State Pharmacy Council{' '}
                <span className="text-[var(--t-primary)]">pharmacist registry</span>
              </h1>
              <p className="mx-auto max-w-2xl text-[0.95rem] leading-relaxed text-[var(--t-muted)] sm:text-base">
                Look up any pharmacist by name or RPC number, verify registration status and validity, and open a
                complete profile with education and work history.
              </p>
            </>
          ) : (
            <div className="space-y-1.5">
              <p className="type-label flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--t-primary)' }} aria-hidden="true" />
                Registry search
              </p>
              <h1 className="font-display text-xl font-bold tracking-tight text-[var(--t-ink)] sm:text-2xl">
                Search the Telangana State Pharmacy Council pharmacist registry
              </h1>
            </div>
          )}

          <div className={searched ? 'max-w-4xl' : 'mx-auto max-w-2xl pt-1'}>
            <SearchPanel
              query={state.q}
              onQuery={(q) => patch({ q })}
              searched={searched}
              onSearch={doSearch}
              onReset={reset}
            />
          </div>
        </div>
      </section>

      <StatsStrip
        stats={snapshot.stats}
        lastSync={formatIstTimestamp(snapshot.lastSyncIso)}
        freshnessLabel={snapshot.freshness.label}
        stale={snapshot.freshness.state === 'stale'}
        statusDot={statusDot}
        expanded={statsExpanded}
        onToggle={() => setStatsExpanded((v) => !v)}
        onSelectCategory={(cat) => patch({ categories: [cat] })}
      />

      {!searched ? (
        <div className="card overflow-hidden">
          <div className="grid md:grid-cols-2">
            <div className="p-5 sm:p-6">
              <p className="type-label">How it works</p>
              <div className="mt-4 space-y-4">
                {STEPS.map((step) => (
                  <div key={step.n} className="flex gap-3.5">
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl font-mono text-[0.7rem] font-semibold"
                      style={{ background: 'var(--t-surface)', color: 'var(--t-ink-soft)' }}
                      aria-hidden="true"
                    >
                      {step.n}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--t-ink)]">
                        {step.title}
                      </div>
                      <p className="mt-1 text-[0.8rem] leading-relaxed text-[var(--t-muted)]">{step.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div
              className="border-t p-5 sm:p-6 md:border-l md:border-t-0"
              style={{ borderColor: 'var(--t-border)', background: 'var(--t-surface-2)' }}
            >
              <p className="type-label">What each profile includes</p>
              <ul className="mt-4 space-y-3">
                {PROFILE_ITEMS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[0.82rem] leading-snug text-[var(--t-ink-soft)]">
                    <span
                      className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full"
                      style={{ background: 'var(--t-primary-soft)', color: 'var(--t-primary)' }}
                      aria-hidden="true"
                    >
                      <CheckIcon size={11} weight="bold" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-5 border-t pt-4 text-[0.72rem] leading-relaxed text-[var(--t-muted)]" style={{ borderColor: 'var(--t-border)' }}>
                Records are refreshed daily from the council’s public website. This is an unofficial index — always
                verify with official sources.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {searched && !errorText ? (
        <section className="card space-y-3 p-3 sm:p-4" aria-label="Search results controls">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="font-display text-xl font-bold tabular-nums text-[var(--t-ink)]">
              {sorted.length.toLocaleString('en-IN')}{' '}
              <span className="font-sans text-sm font-medium text-[var(--t-muted)]">results</span>
            </div>
            {capped ? (
              <span
                className="rounded-full px-2.5 py-1 text-[0.7rem] font-medium text-[var(--t-ink-soft)]"
                style={{ background: 'var(--t-surface)' }}
              >
                First {MAX_SEARCH_RESULTS} shown — narrow your search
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
                <div className="flex items-center gap-1.5">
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
                    className="select"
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
                      className="btn btn-outline h-11 w-11 px-0"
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
            style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
          >
            {CATEGORY_FILTERS.map((cat) => {
              const on = cat === category;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => patch({ categories: cat === 'all' ? [] : [cat] })}
                  aria-pressed={on}
                  className="inline-flex min-h-9 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                  style={
                    on
                      ? { background: 'var(--t-ink)', borderColor: 'var(--t-ink)', color: 'var(--t-card)' }
                      : { background: 'var(--t-surface-2)', borderColor: 'var(--t-border)', color: 'var(--t-ink-soft)' }
                  }
                >
                  {cat !== 'all' ? (
                    <span
                      className="mr-1.5 h-2 w-2 shrink-0 rounded-full"
                      style={{ background: CATEGORY_COLORS[cat] }}
                      aria-hidden="true"
                    />
                  ) : null}
                  {cat === 'all' ? 'All' : cat}
                  {categoryCounts ? (
                    <span className="tabular-nums opacity-65">{` (${(categoryCounts[cat] || 0).toLocaleString('en-IN')})`}</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {filterChips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-3" style={{ borderColor: 'var(--t-border)' }}>
              <span className="type-label mr-1">Active filters</span>
              {filterChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.remove}
                  aria-label={`Remove ${chip.label} filter: ${chip.value}`}
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-[var(--t-danger-soft)]"
                  style={{
                    borderColor: 'var(--t-primary-border)',
                    background: 'var(--t-primary-soft)',
                    color: 'var(--t-ink)',
                  }}
                >
                  <span style={{ color: 'var(--t-muted)' }}>{chip.label}:</span>
                  {chip.value}
                  <XIcon size={12} aria-hidden="true" />
                </button>
              ))}
              <button type="button" onClick={clearRefiners} className="btn btn-ghost min-h-8 px-2 text-xs">
                Clear filters
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <p id="search-status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {searched ? (
        <div>
          {errorText ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-2xl border px-4 py-12 text-center"
              style={{ borderColor: 'var(--t-danger-border)', background: 'var(--t-danger-soft)' }}
            >
              <p className="font-display text-lg font-semibold text-[var(--t-ink)]">{errorText.title}</p>
              <p className="max-w-md text-sm text-[var(--t-muted)]">{errorText.detail}</p>
              <button type="button" onClick={doSearch} className="btn btn-primary">
                Try again
              </button>
            </div>
          ) : showSkeleton ? (
            <>
              <div className="space-y-2.5 md:hidden" aria-hidden="true">
                {[0, 1, 2].map((card) => (
                  <div key={card} className="card space-y-2.5 p-4">
                    {MOBILE_SKELETON_WIDTHS.map((w, i) => (
                      <div key={i} className="skeleton h-3" style={{ width: `${w}%` }} />
                    ))}
                  </div>
                ))}
              </div>
              <div className="card hidden space-y-4 p-5 md:block" aria-hidden="true">
                {SKELETON_WIDTHS.map((w, i) => (
                  <div key={i} className="skeleton h-4" style={{ width: `${w}%` }} />
                ))}
              </div>
            </>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={<>No results{state.q.trim() ? ` for “${state.q.trim()}”` : ''}</>}
              detail={
                <ul className="space-y-1">
                  <li>Check the spelling, or try fewer letters</li>
                  <li>
                    Searching by RPC number starts with <span className="font-mono tabular-nums">TG…</span>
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
                    className="btn btn-danger-soft"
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
                <div className="flex flex-col items-center gap-2 py-5">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((v) => v + RESULT_PAGE_SIZE)}
                    className="btn btn-outline px-5"
                  >
                    Load more
                  </button>
                  <span className="text-xs tabular-nums text-[var(--t-muted)]">
                    {remaining.toLocaleString('en-IN')} more results available
                  </span>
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
