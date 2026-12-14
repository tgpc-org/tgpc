import { useCallback, useEffect, useMemo, useState } from 'react';
import { CloudSlashIcon } from '@phosphor-icons/react';
import Header from './components/Header';
import StatsStrip from './components/StatsStrip';
import SearchPanel from './components/SearchPanel';
import ResultsTable from './components/ResultsTable';
import RecordDrawer from './components/RecordDrawer';
import Notices from './pages/Notices';
import Dispatch from './pages/Dispatch';
import Admin from './pages/Admin';
import { useRoute } from './lib/router';
import Banner, { RetryButton } from './components/Banner';
import Refiners, {
  EMPTY_FILTERS,
  activeFilterCount,
  type AdvancedFilters,
} from './components/Refiners';
import ScenarioSwitch, { SCENARIO_HOURS, type Scenario } from './components/ScenarioSwitch';
import { fetchStats, type StatsResponse } from './lib/api';
import { freshnessFromHours, STALE_HOURS } from './lib/freshness';
import { MAX_SEARCH_RESULTS, isTruncated } from './lib/searchLimits';
import { parseDdMmYyyy } from './lib/dates';
import type { ExportContext } from './lib/exporters';
import {
  CATEGORY_LABELS,
  RECORDS,
  TOTAL_REGISTRATIONS,
  type Category,
  type PharmacistRecord,
} from './data/records';

type Phase = 'loading' | 'ready' | 'error';

/** Simulated round trip. Phase 2 replaces this with the Supabase query. */
const LATENCY_MS = 600;

function clockTime(d: Date): string {
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const route = useRoute();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [filters, setFilters] = useState<AdvancedFilters>(EMPTY_FILTERS);
  const [selected, setSelected] = useState<PharmacistRecord | null>(null);

  const [scenario, setScenario] = useState<Scenario>('ready');
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [browserOffline, setBrowserOffline] = useState(
    () => typeof navigator !== 'undefined' && !navigator.onLine
  );
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [statsRound, setStatsRound] = useState(0);
  const [statsRefreshing, setStatsRefreshing] = useState(false);

  // Mock /api/stats: fetched once on mount. `stats.hours` then drives the
  // freshness strip/banners; flipping the scenario switcher clears it so the
  // simulated states take over again. State lives here in App (which stays
  // mounted across hash routes), so it persists to Notices/Dispatch/Admin
  // and back.
  useEffect(() => {
    let cancelled = false;
    fetchStats(0)
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => {
        /* keep the simulated scenario when the mock fails */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshStats = useCallback(() => {
    setStatsRefreshing(true);
    const next = statsRound + 1;
    setStatsRound(next);
    fetchStats(next)
      .then(setStats)
      .catch(() => {
        /* keep the previous payload */
      })
      .finally(() => setStatsRefreshing(false));
  }, [statsRound]);

  const handleScenario = useCallback((s: Scenario) => {
    setScenario(s);
    setStats(null); // scenario switcher reclaims freshness control
  }, []);

  // Real connectivity events, so the offline banner is not purely simulated.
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

  // Each page starts at the top; the browser does not reset scroll for hashes.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  useEffect(() => {
    setPhase('loading');
    // "No cache" failure: the rows disappear as the request fails.
    if (scenario === 'error') setLoadedAt(null);
    // Hold the skeleton indefinitely so the loading state can be inspected.
    if (scenario === 'loading') return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (scenario === 'error' || scenario === 'refresh-failed' || scenario === 'offline') {
        // A failed refresh should not wipe readable results off the screen, so
        // whatever loaded earlier stays put behind the banner.
        setPhase('error');
        return;
      }
      setPhase('ready');
      setLoadedAt(new Date());
    }, LATENCY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [scenario, attempt]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
    setScenario((s) =>
      s === 'error' || s === 'refresh-failed' || s === 'offline' ? 'ready' : s
    );
  }, []);

  // Stable identity: the drawer's focus-trap effect depends on this callback.
  const closeDrawer = useCallback(() => setSelected(null), []);

  const rows = useMemo(() => {
    if (!loadedAt) return [];
    const needle = query.trim().toLowerCase();
    const rpc = filters.registration_number.trim().toUpperCase();
    const name = filters.name.trim().toLowerCase();
    const father = filters.father_name.trim().toLowerCase();
    const validIso = filters.valid_till.trim() === '' ? null : parseDdMmYyyy(filters.valid_till);

    return RECORDS.filter((r) => {
      const matchesCategory = category === 'all' || r.category === category;
      if (!matchesCategory) return false;
      if (needle) {
        const hit =
          r.name.toLowerCase().includes(needle) ||
          r.registration_number.toLowerCase().includes(needle) ||
          (r.father_name ?? '').toLowerCase().includes(needle);
        if (!hit) return false;
      }
      // RPC refiner is prefix-only, mirroring the API's `ilike.TG%`.
      if (rpc && !r.registration_number.toUpperCase().startsWith(rpc)) return false;
      if (name && !r.name.toLowerCase().includes(name)) return false;
      if (father && !(r.father_name ?? '').toLowerCase().includes(father)) return false;
      if (filters.gender && r.gender !== filters.gender) return false;
      if (filters.status && r.status !== filters.status) return false;
      // Unparsable dates are reported by the refiner and never applied.
      if (validIso && r.validity_date !== validIso) return false;
      return true;
    });
  }, [query, category, filters, loadedAt]);

  // The backend never returns more than MAX_SEARCH_RESULTS for one query.
  const capped = isTruncated(rows.length);
  const visibleRows = useMemo(() => rows.slice(0, MAX_SEARCH_RESULTS), [rows]);

  const dateInvalid = filters.valid_till.trim() !== '' && parseDdMmYyyy(filters.valid_till) === null;
  const refined = activeFilterCount(filters) > 0 || category !== 'all';

  // What the CSV/PDF buttons serialise: the capped rows the user can see, plus
  // the filter description the live export header carries.
  const exportCtx = useMemo<ExportContext>(() => {
    const active: string[] = [];
    if (category !== 'all') active.push(`Category: ${CATEGORY_LABELS[category]}`);
    if (filters.registration_number.trim()) active.push(`RPC: ${filters.registration_number.trim()}`);
    if (filters.name.trim()) active.push(`Name: ${filters.name.trim()}`);
    if (filters.father_name.trim()) active.push(`Father: ${filters.father_name.trim()}`);
    if (filters.gender) active.push(`Gender: ${filters.gender}`);
    if (filters.status) active.push(`Status: ${filters.status}`);
    if (filters.valid_till.trim()) active.push(`Valid Till: ${filters.valid_till.trim()}`);
    return {
      rows: visibleRows,
      filteredCount: rows.length,
      totalCount: TOTAL_REGISTRATIONS,
      isFiltered: refined,
      query: query.trim(),
      filters: active,
    };
  }, [visibleRows, rows.length, category, filters, refined, query]);

  const effectiveHours = stats?.hours ?? SCENARIO_HOURS[scenario];
  const snap = freshnessFromHours(effectiveHours);
  const loading = phase === 'loading';
  const failed = phase === 'error';
  const offline = browserOffline || scenario === 'offline';
  const ageLabel = loadedAt ? clockTime(loadedAt) : null;

  // Registry state stays mounted underneath, so going back to it keeps the
  // query, filters and open drawer.
  if (route !== 'registry') {
    return (
      <div className="min-h-dvh bg-kumo-canvas">
        <Header route={route} />
        {route === 'notices' ? <Notices /> : route === 'dispatch' ? <Dispatch /> : <Admin />}
        <footer className="border-t border-kumo-hairline px-4 py-4">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-kumo-subtle">
            <span>Telangana State Pharmacy Council</span>
            <span aria-hidden="true">·</span>
            <span>Mock data — not connected to the live registry</span>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-kumo-canvas">
      <Header route={route} />

      {offline ? (
        <Banner
          tone="danger"
          icon={CloudSlashIcon}
          title="You’re offline"
          action={<RetryButton onClick={retry} />}
        >
          {ageLabel
            ? `Searching only the results loaded at ${ageLabel}. Reconnect to search the full registry.`
            : 'The registry cannot be reached until the connection returns.'}
        </Banner>
      ) : failed ? (
        <Banner
          tone="danger"
          title={ageLabel ? 'Couldn’t refresh the registry' : 'Registry unavailable'}
          action={<RetryButton onClick={retry} />}
        >
          {ageLabel
            ? `Showing results loaded at ${ageLabel}. The registry may have newer records.`
            : 'No records could be loaded. Check the connection and try again.'}
        </Banner>
      ) : snap.state === 'stale' ? (
        <Banner tone="caution" title="Registry snapshot is stale">
          {`Last pipeline sync was ${snap.label} — past the ${STALE_HOURS}h threshold. Pharmacists registered since then may be missing.`}
        </Banner>
      ) : snap.state === 'aging' ? (
        <Banner tone="caution" title={`Last sync was ${snap.label}`}>
          Within tolerance — the pipeline runs a few times a day. Only a sustained gap is
          treated as stale.
        </Banner>
      ) : null}

      <main>
        <StatsStrip hours={effectiveHours} stats={stats} />
        <SearchPanel
          query={query}
          onQuery={setQuery}
          category={category}
          onCategory={setCategory}
          count={visibleRows.length}
          total={TOTAL_REGISTRATIONS}
        >
          <Refiners
            value={filters}
            onChange={setFilters}
            onClear={() => setFilters(EMPTY_FILTERS)}
            dateInvalid={dateInvalid}
          />
        </SearchPanel>
        <ResultsTable
          rows={visibleRows}
          loading={loading}
          error={failed}
          query={query.trim()}
          capped={capped}
          refined={refined}
          exportCtx={exportCtx}
          onOpen={setSelected}
          onRetry={retry}
        />
      </main>

      <footer className="mt-4 border-t border-kumo-hairline px-4 py-4">
        <div className="mx-auto flex max-w-6xl flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ScenarioSwitch value={scenario} onChange={handleScenario} />
            <button
              type="button"
              onClick={refreshStats}
              disabled={statsRefreshing}
              aria-label="Refresh stats"
              className="rounded-[4px] border border-kumo-line bg-kumo-fill px-2.5 py-1 text-[12px] font-medium tabular-nums text-kumo-strong transition-colors hover:bg-kumo-tint disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
            >
              {statsRefreshing ? 'Refreshing…' : 'Refresh stats'}
              {stats && !statsRefreshing && (
                <span className="ml-1.5 text-[11px] font-normal text-kumo-subtle">
                  mock /api/stats
                </span>
              )}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-kumo-subtle">
            <span>Telangana State Pharmacy Council</span>
            <span className="hidden sm:inline">·</span>
            <span>Mock data — not connected to the live registry</span>
            <span className="ml-auto">React + Kumo prototype</span>
          </div>
        </div>
      </footer>

      <RecordDrawer record={selected} onClose={closeDrawer} />
    </div>
  );
}
