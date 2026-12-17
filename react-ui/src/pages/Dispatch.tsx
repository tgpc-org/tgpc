/**
 * Dispatch list — a port of the earlier live page: underline
 * search, year chips with counts (no "All"), bordered PDF cards using
 * `/pdf.svg`, chunked rendering (40/page), loading blocks and the
 * "No files" empty state.
 */
import { useEffect, useMemo, useState } from 'react';
import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react';
import YearTabs from '../components/YearTabs';
import LoadError from '../components/LoadError';
import { fetchDispatchFiles, type ApiFailure } from '../lib/api';
import { MONTHS } from '../lib/dates';
import { dispatchFileUrl } from '../lib/dispatchNames';
import type { DispatchFile } from '../lib/types';

const PAGE_SIZE = 40;

function fmt(f: DispatchFile): string {
  const p = f.parsed;
  if (!p) return f.name.replace(/\.pdf$/i, '');
  return `${p.d} ${MONTHS[Number(p.mo) - 1]} ${p.y}`;
}

const kb = (bytes?: number) => (bytes ? `${Math.round(bytes / 1024)} KB` : '');

export default function Dispatch() {
  const [files, setFiles] = useState<DispatchFile[] | null>(null);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [year, setYear] = useState<string | null>(null);
  const [query, setQuery] = useState('');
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

  return (
    <div className="space-y-4">
      <h1 className="sr-only">TGPC dispatch list</h1>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <MagnifyingGlassIcon
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]"
            aria-hidden="true"
          />
          <label htmlFor="dispatch-search" className="sr-only">
            Search dispatch files
          </label>
          <input
            id="dispatch-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files"
            aria-label="Search dispatch files"
            autoComplete="off"
            className="w-full border-b-2 border-[var(--t-border)] bg-transparent py-1.5 pl-9 pr-9 text-[0.95rem] outline-none transition-colors focus:border-[#00cc66] max-sm:text-base"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-none transition-colors"
              style={{ background: 'var(--t-surface)', color: 'var(--t-muted)' }}
            >
              <XIcon size={12} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <YearTabs years={years} value={activeYear} onChange={setYear} />

      {loading ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded bg-[var(--t-surface)]" />
          ))}
        </div>
      ) : error ? (
        <LoadError
          failure={error}
          subject="Dispatch list"
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-[0.85rem]" style={{ color: 'var(--t-muted)' }}>
          No files
        </p>
      ) : (
        <>
          {anyStale ? (
            <p
              role="status"
              className="rounded-lg px-3 py-2 text-[0.75rem]"
              style={{ background: 'rgba(239,68,68,0.08)', color: 'var(--t-ink)' }}
            >
              Showing the last known dispatch listing — the archive is not answering right now.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {shown.map((f) => (
              <a
                key={f.name}
                href={dispatchFileUrl(f.name)}
                target="_blank"
                rel="noopener"
                className="flex items-center gap-2.5 rounded-xl border border-[var(--t-border)] p-3 no-underline transition-colors hover:bg-[var(--t-surface-3)]"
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
                  <div className="truncate text-[0.85rem] font-semibold">{fmt(f)}</div>
                  <div className="text-[0.7rem]" style={{ color: 'var(--t-muted)' }}>
                    {kb(f.size)}
                    {f.stale ? (
                      <span
                        className="ml-1 inline-block rounded px-1.5 py-0.5 text-[0.65rem] font-semibold"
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
            <div className="flex justify-center pt-3">
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="cursor-pointer rounded-full border-none px-4 py-2.5 text-[0.75rem] font-semibold transition-colors hover:bg-[rgba(0,204,102,0.14)]"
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
