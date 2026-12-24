/**
 * Dispatch list: visible page header, search, year tabs with counts, PDF cards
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
    <div className="flex h-full min-h-0 flex-col gap-3 sm:gap-4">
      <PageHeader
        eyebrow="Council archive"
        title="Dispatch list"
        description="Per-date dispatch-list PDFs published by the council, grouped by year."
        meta={countLabel}
      />

      <div className="card shrink-0 space-y-3.5 p-3.5 sm:p-4">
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
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4" aria-busy="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card h-24 p-4">
                <div className="skeleton h-full w-full" />
              </div>
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <LoadError
            failure={error}
            subject="Dispatch list"
            onRetry={() => setAttempt((n) => n + 1)}
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <EmptyState
          title={query.trim() ? `No files match “${query.trim()}”` : 'No dispatch files for this year'}
          detail={
            query.trim()
              ? 'Try a shorter search, check another year, or clear the search.'
              : 'Choose a different year above.'
          }
          action={
            query.trim() ? (
              <button type="button" onClick={() => setQuery('')} className="btn btn-primary">
                Clear search
              </button>
            ) : undefined
          }
        />
        </div>
      ) : (
        <div className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1 pb-1">
          {anyStale ? (
            <p
              role="status"
              className="rounded-xl border px-4 py-3 text-xs font-medium"
              style={{
                background: 'var(--t-danger-soft)',
                borderColor: 'var(--t-danger-border)',
                color: 'var(--t-ink)',
              }}
            >
              Showing the last known dispatch listing — the archive is not answering right now.
            </p>
          ) : null}
          <div className="animate-fade-up grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {shown.map((f) => (
              <a
                key={f.name}
                href={dispatchFileUrl(f.name)}
                target="_blank"
                rel="noopener"
                aria-label={`Dispatch List ${fmt(f)} PDF${f.size ? `, ${kb(f.size)}` : ''} — opens in a new tab`}
                title="Opens in a new tab"
                className="card group flex items-start gap-3.5 p-4 no-underline transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--t-primary)] hover:shadow-[var(--t-shadow-lg)]"
              >
                <span
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
                  style={{ background: 'var(--t-danger-soft)', color: 'var(--t-danger)' }}
                >
                  <img src="/pdf.svg" alt="" width={22} height={22} className="block" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="type-label">Dispatch List</div>
                    <span
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors group-hover:bg-[var(--t-surface)]"
                      aria-hidden="true"
                    >
                      <ArrowUpRightIcon size={14} className="text-[var(--t-faint)] group-hover:text-[var(--t-ink)]" />
                    </span>
                  </div>
                  <div className="mt-1 font-display text-[0.95rem] font-semibold text-[var(--t-ink)]">{fmt(f)}</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.72rem] text-[var(--t-muted)]">
                    <span>PDF{f.size ? ` · ${kb(f.size)}` : ''}</span>
                    {f.stale ? (
                      <span
                        className="inline-block rounded-full border px-1.5 py-0.5 text-[0.65rem] font-semibold text-[var(--t-ink)]"
                        style={{ background: 'var(--t-danger-soft)', borderColor: 'var(--t-danger-border)' }}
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
            <div className="flex flex-col items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="btn btn-outline px-5"
              >
                Load more
              </button>
              <span className="text-xs tabular-nums text-[var(--t-muted)]">
                {remaining.toLocaleString('en-IN')} more files available
              </span>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
