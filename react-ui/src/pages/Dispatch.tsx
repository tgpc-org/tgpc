/**
 * Dispatch list: visible page header, search, year pills with counts, PDF cards
 * in a responsive grid, stale-listing notice, loading/error states. Year and
 * search mirror to the URL (`?year=&q=`) like Notices.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRightIcon } from '@phosphor-icons/react';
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
    <div className="space-y-5">
      <PageHeader
        title="Dispatch list"
        description="Per-date dispatch-list PDFs published by the council, grouped by year."
        meta={countLabel}
      />

      <div className="card space-y-3 p-3 sm:p-4">
        <SearchField
          id="dispatch-search"
          value={query}
          onChange={setQuery}
          placeholder="Search dispatch files…"
          label="Search dispatch files"
        />
        <YearTabs years={years} value={activeYear} onChange={setYear} />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card h-24 animate-pulse" />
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
              <button type="button" onClick={() => setQuery('')} className="btn btn-success-soft">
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
              className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              style={{
                background: 'rgba(239,68,68,0.08)',
                borderColor: 'rgba(239,68,68,0.25)',
                color: 'var(--t-ink)',
              }}
            >
              Showing the last known dispatch listing — the archive is not answering right now.
            </p>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((f) => (
              <a
                key={f.name}
                href={dispatchFileUrl(f.name)}
                target="_blank"
                rel="noopener"
                aria-label={`Dispatch List ${fmt(f)} PDF${f.size ? `, ${kb(f.size)}` : ''} — opens in a new tab`}
                title="Opens in a new tab"
                className="card group flex items-start gap-3 p-4 no-underline transition-colors hover:border-[#00cc66] hover:bg-[var(--t-hover)]"
              >
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                  style={{ background: 'rgba(239,68,68,0.1)' }}
                >
                  <img src="/pdf.svg" alt="" width={22} height={22} className="block" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="type-label">Dispatch List</div>
                    <ArrowUpRightIcon
                      size={14}
                      className="shrink-0 text-[var(--t-faint)] transition-colors group-hover:text-[var(--t-ink)]"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-1 truncate text-[0.9rem] font-semibold text-[var(--t-ink)]">{fmt(f)}</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--t-muted)]">
                    <span>PDF{f.size ? ` · ${kb(f.size)}` : ''}</span>
                    {f.stale ? (
                      <span
                        className="inline-block rounded-full px-1.5 py-0.5 text-[0.65rem] font-semibold"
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
                className="btn btn-soft px-5"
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
