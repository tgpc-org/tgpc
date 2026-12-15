import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloudSlashIcon } from '@phosphor-icons/react';
import StatsStrip from '../components/StatsStrip';
import SearchPanel from '../components/SearchPanel';
import ResultsTable from '../components/ResultsTable';
import Refiners, { EMPTY_FILTERS, activeFilterCount, type AdvancedFilters } from '../components/Refiners';
import Banner, { RetryButton } from '../components/Banner';
import {
  getStats,
  hasActiveFilters,
  searchWithRefiners,
  type AdvancedFilters as ApiFilters,
  type ApiFailure,
} from '../lib/api';
import { freshnessFromHours, STALE_HOURS } from '../lib/freshness';
import { MAX_SEARCH_RESULTS, isTruncated } from '../lib/searchLimits';
import { parseDdMmYyyy } from '../lib/dates';
import { CATEGORY_LABELS, type Category, type PharmacistRecord, type StatsPayload } from '../lib/types';
import {
  parseRegistryState,
  registrySearchParams,
  type RegistryState,
  type SortKey,
} from '../lib/query';
import { navigate, useLocation } from '../lib/router';
import type { ExportContext } from '../lib/exporters';

/** A request is only fired once the reader stops editing for this long. */
const APPLY_DEBOUNCE_MS = 300;

function toApiFilters(state: RegistryState): ApiFilters {
  return {
    name: state.name,
    father_name: state.father,
    registration_number: state.rpc,
    category: state.categories,
    gender: state.gender,
    status: state.status,
    valid_till: state.till,
  };
}

/** Refiner dates are typed DD/MM/YYYY; the API wants ISO. */
function apiFilters(state: RegistryState): ApiFilters {
  const base = toApiFilters(state);
  const iso = state.till.trim() === '' ? null : parseDdMmYyyy(state.till);
  return { ...base, valid_till: iso ?? '' };
}

function sortRows(rows: PharmacistRecord[], sort: SortKey, dir: 'asc' | 'desc'): PharmacistRecord[] {
  if (sort === 'rank') return rows;
  const sign = dir === 'asc' ? 1 : -1;
  const value = (r: PharmacistRecord): string =>
    (sort === 'registration_number'
      ? r.registration_number
      : sort === 'validity_date'
        ? (r.validity_date ?? '')
        : (r[sort] ?? '')) + '';
  return [...rows].sort((a, b) => value(a).localeCompare(value(b)) * sign);
}

export default function Registry({ onOpen }: { onOpen: (reg: string) => void }) {
  const loc = useLocation();
  const urlState = useMemo(() => parseRegistryState(new URLSearchParams(loc.search)), [loc.search]);

  // The component owns a draft of the URL state so typing stays instant; a
  // debounced effect writes it back, and popstate syncs it in the other
  // direction. `lastWritten` separates our own writes from real navigation.
  const [state, setState] = useState<RegistryState>(urlState);
  const lastWritten = useRef<string | null>(null);

  useEffect(() => {
    const search = loc.search.replace(/^\?/, '');
    if (search === lastWritten.current) return;
    setState(parseRegistryState(new URLSearchParams(loc.search)));
  }, [loc.search]);

  useEffect(() => {
    const qs = registrySearchParams(state).toString();
    if (qs === loc.search.replace(/^\?/, '')) return;
    const timer = window.setTimeout(() => {
      lastWritten.current = qs;
      navigate(`/?${qs}`, { replace: true });
    }, APPLY_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state, loc.search]);

  const patch = useCallback((next: Partial<RegistryState>) => {
    setState((prev) => ({ ...prev, ...next }));
  }, []);

  /* ── Data ─────────────────────────────────────────────────────────────── */

  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [statsRefreshing, setStatsRefreshing] = useState(false);
  const [statsFailed, setStatsFailed] = useState(false);

  const loadStats = useCallback(async () => {
    setStatsRefreshing(true);
    const payload = await getStats();
    setStats(payload);
    setStatsFailed(payload === null);
    setStatsRefreshing(false);
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const [rows, setRows] = useState<PharmacistRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [attempt, setAttempt] = useState(0);

  const filters = apiFilters(state);
  const query = state.q.trim();
  const canSearch = query.length >= 3 || hasActiveFilters(filters);
  // Serialised so the effect keys off actual changes, not object identity.
  const requestKey = JSON.stringify([query, filters, attempt]);

  useEffect(() => {
    if (!canSearch) {
      setRows([]);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    searchWithRefiners(query, filters).then((outcome) => {
      if (cancelled) return;
      setLoading(false);
      if (outcome.kind === 'ok') {
        setRows(outcome.records);
      } else {
        setError(outcome);
        setRows([]);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, canSearch]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
    void loadStats();
  }, [loadStats]);

  /* ── Derived view state ──────────────────────────────────────────────── */

  const sorted = useMemo(() => sortRows(rows, state.sort, state.dir), [rows, state.sort, state.dir]);
  const visibleRows = useMemo(() => sorted.slice(0, MAX_SEARCH_RESULTS), [sorted]);
  const capped = isTruncated(visibleRows.length);
  const refined = state.categories.length > 0 || activeFilterCount({
    ...EMPTY_FILTERS,
    registration_number: state.rpc,
    name: state.name,
    father_name: state.father,
    gender: state.gender as AdvancedFilters['gender'],
    status: state.status as AdvancedFilters['status'],
    valid_till: state.till,
  }) > 0;

  const dateInvalid = state.till.trim() !== '' && parseDdMmYyyy(state.till) === null;

  const exportCtx = useMemo<ExportContext>(() => {
    const active: string[] = [];
    if (state.categories.length > 0) {
      active.push(`Category: ${state.categories.map((c) => CATEGORY_LABELS[c]).join(', ')}`);
    }
    if (state.rpc.trim()) active.push(`RPC: ${state.rpc.trim()}`);
    if (state.name.trim()) active.push(`Name: ${state.name.trim()}`);
    if (state.father.trim()) active.push(`Father: ${state.father.trim()}`);
    if (state.gender) active.push(`Gender: ${state.gender}`);
    if (state.status) active.push(`Status: ${state.status}`);
    if (state.till.trim()) active.push(`Valid Till: ${state.till.trim()}`);
    return {
      rows: visibleRows,
      filteredCount: rows.length,
      totalCount: stats?.stats?.total ?? 0,
      isFiltered: refined,
      query,
      filters: active,
    };
  }, [visibleRows, rows.length, stats, refined, query, state]);

  /* ── Connection / freshness banners ──────────────────────────────────── */

  const [browserOffline, setBrowserOffline] = useState(() => !navigator.onLine);
  useEffect(() => {
    const online = () => setBrowserOffline(false);
    const offline = () => setBrowserOffline(true);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, []);

  const hours = useMemo(() => {
    if (!stats?.lastSync) return null;
    const then = Date.parse(stats.lastSync);
    if (Number.isNaN(then)) return null;
    return Math.max(0, (Date.now() - then) / 3_600_000);
  }, [stats]);

  const snap = freshnessFromHours(hours);

  const onSort = (key: SortKey) => {
    patch({
      sort: key,
      dir: state.sort === key && state.dir === 'asc' ? 'desc' : 'asc',
    });
  };

  const category: Category | 'all' = state.categories[0] ?? 'all';

  return (
    <>
      {browserOffline ? (
        <Banner tone="danger" icon={CloudSlashIcon} title="You’re offline" action={<RetryButton onClick={retry} />}>
          The registry cannot be reached until the connection returns.
        </Banner>
      ) : error ? (
        <Banner
          tone="danger"
          title={error.kind === 'rate-limited' ? 'Too many searches' : 'Registry unavailable'}
          action={<RetryButton onClick={retry} />}
        >
          {error.kind === 'rate-limited'
            ? `The service is rate-limiting this connection${error.retryAfterSeconds ? ` for ${error.retryAfterSeconds}s` : ''}.`
            : 'Search results could not be loaded. Nothing was cached from an earlier visit.'}
        </Banner>
      ) : statsFailed ? (
        <Banner tone="caution" title="Registry figures unavailable">
          Counts and sync freshness could not be loaded. Searching still works.
        </Banner>
      ) : snap.state === 'stale' ? (
        <Banner tone="caution" title="Registry snapshot is stale">
          {`Last pipeline sync was ${snap.label} — past the ${STALE_HOURS}h threshold. Pharmacists registered since then may be missing.`}
        </Banner>
      ) : snap.state === 'aging' ? (
        <Banner tone="caution" title={`Last sync was ${snap.label}`}>
          Within tolerance — the pipeline runs a few times a day. Only a sustained gap is treated as
          stale.
        </Banner>
      ) : null}

      <StatsStrip hours={hours} stats={stats?.stats ?? null} />
      <SearchPanel
        query={state.q}
        onQuery={(q) => patch({ q })}
        category={category}
        onCategory={(c) => patch({ categories: c === 'all' ? [] : [c] })}
        count={visibleRows.length}
      >
        <Refiners
          value={{
            ...EMPTY_FILTERS,
            registration_number: state.rpc,
            name: state.name,
            father_name: state.father,
            gender: state.gender as AdvancedFilters['gender'],
            status: state.status as AdvancedFilters['status'],
            valid_till: state.till,
          }}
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
          onClear={() =>
            patch({ rpc: '', name: '', father: '', gender: '', status: '', till: '' })
          }
          dateInvalid={dateInvalid}
        />
      </SearchPanel>

      <ResultsTable
        rows={visibleRows}
        loading={loading}
        error={error}
        query={query}
        capped={capped}
        refined={refined}
        tooShort={!canSearch && query.length > 0}
        sort={state.sort}
        dir={state.dir}
        onSort={onSort}
        exportCtx={exportCtx}
        onOpen={(r) => onOpen(r.registration_number)}
        onRetry={retry}
      />

      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 pb-6">
        <button
          type="button"
          onClick={() => void loadStats()}
          disabled={statsRefreshing}
          className="rounded-[4px] border border-kumo-line bg-kumo-fill px-2.5 py-1 text-[11px] font-medium tabular-nums text-kumo-strong transition-colors hover:bg-kumo-tint disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
        >
          {statsRefreshing ? 'Refreshing…' : 'Refresh figures'}
        </button>
        {state.sort !== 'rank' && (
          <button
            type="button"
            onClick={() => patch({ sort: 'rank', dir: 'asc' })}
            className="text-[11px] text-kumo-subtle underline-offset-2 hover:text-kumo-strong hover:underline"
          >
            Back to relevance order
          </button>
        )}
      </div>
    </>
  );
}
