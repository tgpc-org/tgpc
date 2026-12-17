/**
 * Notices page — a port of the earlier live page: underline search,
 * year chips with counts, desktop date/title grid with notice-link chips
 * (PDFs get the red tint + dot from app.css), mobile cards, and the list
 * fitted to the space above the fixed footer. Year/search also mirror to
 * the URL (`?year=&q=`) so a view is shareable.
 */
import { useEffect, useMemo, useState } from 'react';
import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react';
import YearTabs from '../components/YearTabs';
import LoadError from '../components/LoadError';
import { fetchNotices, type ApiFailure } from '../lib/api';
import { MONTHS } from '../lib/dates';
import { useFitToViewport } from '../lib/fitToViewport';
import { parseYearQuery, yearQueryParams } from '../lib/query';
import { navigate, useSearchParams } from '../lib/router';
import type { Notice, NoticeLink } from '../lib/types';

function fmtDate(s: string): string {
  const d = new Date(`${s}T00:00:00`);
  if (Number.isNaN(d.getTime())) return s;
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const yearOf = (s: string) => s.slice(0, 4);
const isPdf = (url: string) => /\.pdf(?:\?.*)?$/i.test(url);
const SKELETON_WIDTHS = [62, 81, 55, 74];

function LinkChips({ links }: { links?: NoticeLink[] }) {
  if (!links?.length) {
    return <span style={{ color: 'var(--t-border-soft)' }}>—</span>;
  }
  return (
    <>
      {links.map((link, i) => (
        <a
          key={i}
          href={link.url}
          target="_blank"
          rel="noopener"
          className={`notice-link rounded px-2.5 py-1.5 text-[0.75rem] font-semibold no-underline ${isPdf(link.url) ? 'is-pdf' : ''}`}
        >
          {isPdf(link.url) ? <span className="notice-dot" aria-hidden="true" /> : null}
          {link.label}
        </a>
      ))}
    </>
  );
}

export default function Notices() {
  const sp = useSearchParams();
  const initial = parseYearQuery(sp);

  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [year, setYear] = useState(initial.year);
  const [query, setQuery] = useState(initial.q);
  const { ref: boxRef, maxHeight } = useFitToViewport<HTMLDivElement>();

  useEffect(() => {
    let cancelled = false;
    setError(null);
    fetchNotices().then((outcome) => {
      if (cancelled) return;
      if (outcome.kind === 'ok') setNotices(outcome.notices);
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
    navigate(qs ? `/notice?${qs}` : '/notice', { replace: true });
  }, [year, query]);

  const years = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notices ?? []) {
      const y = yearOf(n.date);
      counts.set(y, (counts.get(y) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([y, count]) => ({ year: y, count }));
  }, [notices]);

  const activeYear = year && years.some((y) => y.year === year) ? year : (years[0]?.year ?? '');

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return (notices ?? []).filter((n) => {
      if (!activeYear || yearOf(n.date) !== activeYear) return false;
      if (!q) return true;
      return n.title.toLowerCase().includes(q) || fmtDate(n.date).toLowerCase().includes(q);
    });
  }, [notices, activeYear, query]);

  const loading = notices === null && error === null;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">TGPC notices and circulars</h1>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <MagnifyingGlassIcon
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]"
            aria-hidden="true"
          />
          <label htmlFor="notice-search" className="sr-only">
            Search notices
          </label>
          <input
            id="notice-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notices"
            aria-label="Search notices"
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
        <div className="space-y-3 py-4" aria-busy="true">
          {SKELETON_WIDTHS.map((w, i) => (
            <div key={i} className="h-4 animate-pulse rounded bg-[var(--t-surface)]" style={{ width: `${w}%` }} />
          ))}
        </div>
      ) : error ? (
        <LoadError
          failure={error}
          subject="Notices"
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-[0.85rem]" style={{ color: 'var(--t-muted)' }}>
          No notices
        </p>
      ) : (
        <div
          ref={boxRef}
          className="overflow-x-hidden overflow-y-auto"
          style={maxHeight ? { maxHeight } : undefined}
        >
          <div className="hidden md:block">
            <div
              className="items-center border-b py-1.5 text-[0.7rem] font-semibold uppercase text-[var(--t-muted)]"
              style={{
                display: 'grid',
                gridTemplateColumns: '96px 1fr',
                gap: 12,
                borderColor: 'var(--t-border-soft)',
                letterSpacing: '0.5px',
              }}
            >
              <span>Date</span>
              <span>Title / Description &amp; links</span>
            </div>
            {filtered.map((n, i) => (
              <div
                key={i}
                className="text-[0.875rem]"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '96px 1fr',
                  columnGap: 12,
                  rowGap: 6,
                  alignItems: 'start',
                  padding: '12px 0',
                  borderBottom: '1px solid var(--t-surface)',
                }}
              >
                <span className="tabular-nums text-[var(--t-muted)]">{fmtDate(n.date)}</span>
                <span style={{ minWidth: 0 }}>{n.title}</span>
                <span aria-hidden="true" />
                <span className="flex flex-wrap items-center gap-1.5" style={{ minWidth: 0 }}>
                  <LinkChips links={n.links} />
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1 md:hidden">
            {filtered.map((n, i) => (
              <div key={i} className="border-b border-[var(--t-surface)] py-2.5">
                <div className="text-[0.75rem] tabular-nums text-[var(--t-muted)]">{fmtDate(n.date)}</div>
                <div className="mt-0.5 text-[0.875rem]">{n.title}</div>
                {n.links?.length ? (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <LinkChips links={n.links} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
