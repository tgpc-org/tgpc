/**
 * Dispatch list: visible page header, underline search, year chips with
 * counts, PDF cards in a responsive grid, stale-listing notice, loading and
 * error states. Year/search mirror to the URL (`?year=&q=`) like Notices.
 */
import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import SearchField from '../components/SearchField';
import YearTabs from '../components/YearTabs';
import LoadError from '../components/LoadError';
import EmptyState from '../components/EmptyState';
import { fetchDispatchFiles, type ApiFailure } from '../lib/api';
import { MONTHS } from '../lib/dates';
import { dispatchFileUrl } from '../lib/dispatchNames';
import { parseYearQuery, yearQueryParams } from '../lib/query';
import { navigate, useSearchParams } from '../lib/router';
import type { DispatchFile } from '../lib/types';

const PAGE_SIZE = 40;

function fmt(f: DispatchFile): string {
  const p = f.parsed;
  if (!p) return f.name.replace(/\.pdf$/i, '');
  return `${p.d} ${MONTHS[Number(p.mo) - 1]} ${p.y}`;
}

const kb = (bytes?: number) => (bytes ? `${Math.round(bytes / 1024)} KB` : '');

export default function Dispatch() {
  const sp = useSearchParams();
  const initial = parseYearQuery(sp);

  const [files, setFiles] = useState<DispatchFile[] | null>(null);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [year, setYear] = useState(initial.year);
  const [query, setQuery] = useState(initial.q);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    fetchDispatchFiles().then((outcome) => {
      if (cancelled) return;
      if (outcome.kind === 'ok') setFiles(outcome.files);
      else setError(outcome);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Keep the URL canonical so a year/search view is shareable.
  useEffect(() => {
    const qs = yearQueryParams({ year, q: query }).toString();
    const current = window.location.search.replace(/^\?/, '');
    if (qs === current) return;
    navigate(qs ? `/dispatch?${qs}` : '/dispatch', { replace: true });
  }, [year, query]);

  const dated = useMemo(
    () => (files ?? []).filter((f) => f.parsed),
    [files],
  );

  const years = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of dated) counts.set(f.parsed!.y, (counts.get(f.parsed!.y) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([y, count]) => ({ year: y, count }));
  }, [dated]);

  const activeYear = year && years.some((y) => y.year === year) ? year : (years[0]?.year ?? '');

  useEffect(() => setVisible(PAGE_SIZE), [activeYear, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dated.filter((f) => {
      if (!f.parsed || f.parsed.y !== activeYear) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || fmt(f).toLowerCase().includes(q);
    });
  }, [dated, activeYear, query]);

  const shown = filtered.slice(0, visible);
  const remaining = filtered.length - shown.length;
  const loading = files === null && error === null;
  const anyStale = dated.some((f) => f.stale);
  const countLabel = loading ? 'Loading…' : `${filtered.length.toLocaleString('en-IN')} file${filtered.length === 1 ? '' : 's'}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Dispatch list"
        description="Per-date dispatch-list PDFs published by the council, grouped by year."
        meta={countLabel}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <SearchField
            id="dispatch-search"
            value={query}
            onChange={setQuery}
            placeholder="Search dispatch files by date or name"
            label="Search dispatch files"
          />
        </div>
      </div>

      <YearTabs years={years} value={activeYear} onChange={setYear} />

      {loading ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-[var(--t-surface)]" />
          ))}
        </div>
      ) : error ? (
        <LoadError
          failure={error}
          subject="Dispatch list"
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query.trim() ? `No files match “${query.trim()}”` : 'No dispatch files for this year'}
          detail={
            query.trim()
              ? 'Try a shorter search, check another year, or clear the search.'
              : 'Choose a different year above.'
          }
          action={
            query.trim() ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[rgba(0,204,102,0.14)]"
                style={{ borderColor: 'rgba(0,204,102,0.35)', color: 'var(--t-ink)' }}
              >
                Clear search
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {anyStale ? (
            <p
              role="status"
              className="rounded-lg px-3 py-2 text-xs"
              style={{ background: 'rgba(239,68,68,0.08)', color: 'var(--t-ink)' }}
            >
              Showing the last known dispatch listing — the archive is not answering right now.
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((f) => (
              <a
                key={f.name}
                href={dispatchFileUrl(f.name)}
                target="_blank"
                rel="noopener"
                aria-label={`Dispatch List ${fmt(f)} PDF${f.size ? `, ${kb(f.size)}` : ''} — opens in a new tab`}
                title="Opens in a new tab"
                className="flex items-center gap-2.5 rounded-xl border border-[var(--t-border)] p-3.5 no-underline transition-colors hover:bg-[var(--t-surface-3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-ink)]"
                style={{ color: 'var(--t-ink)' }}
              >
                <img src="/pdf.svg" alt="" width={24} height={24} className="block shrink-0" />
                <div className="min-w-0">
                  <div
                    className="text-[0.65rem] font-semibold uppercase tracking-widest"
                    style={{ color: 'var(--t-muted)' }}
                  >
                    Dispatch List
                  </div>
                  <div className="truncate text-[0.9rem] font-semibold">{fmt(f)}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--t-muted)' }}>
                    <span>PDF{f.size ? ` · ${kb(f.size)}` : ''}</span>
                    {f.stale ? (
                      <span
                        className="inline-block rounded px-1.5 py-0.5 text-[0.65rem] font-semibold"
                        style={{ background: 'rgba(239,68,68,0.12)', color: 'var(--t-ink)' }}
                      >
                        may be stale
                      </span>
                    ) : null}
                  </div>
                </div>
              </a>
            ))}
          </div>

          {remaining > 0 ? (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="cursor-pointer rounded-full border-none px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-[rgba(0,204,102,0.14)]"
                style={{ background: 'var(--t-surface-3)', color: 'var(--t-ink-soft)' }}
              >
                Load more · {remaining.toLocaleString('en-IN')} remaining
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
