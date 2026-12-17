/**
 * Notices page: visible page header, underline search, year chips with counts,
 * desktop date/title grid and mobile cards. The list fits the space above the
 * fixed footer, and year/search mirror to the URL (`?year=&q=`).
 */
import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import SearchField from '../components/SearchField';
import YearTabs from '../components/YearTabs';
import LoadError from '../components/LoadError';
import EmptyState from '../components/EmptyState';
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
      {links.map((link, i) => {
        const pdf = isPdf(link.url);
        return (
          <a
            key={i}
            href={link.url}
            target="_blank"
            rel="noopener"
            title="Opens in a new tab"
            aria-label={`${link.label}${pdf ? ' (PDF)' : ''} — opens in a new tab`}
            className={`notice-link rounded-lg px-2.5 py-1.5 text-[0.8rem] font-semibold no-underline transition-colors ${pdf ? 'is-pdf' : ''}`}
          >
            {pdf ? <span className="notice-dot" aria-hidden="true" /> : null}
            {link.label}
          </a>
        );
      })}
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
    const q = query.trim().toLowerCase();
    return (notices ?? []).filter((n) => {
      if (!activeYear || yearOf(n.date) !== activeYear) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        fmtDate(n.date).toLowerCase().includes(q) ||
        (n.links ?? []).some((l) => l.label.toLowerCase().includes(q))
      );
    });
  }, [notices, activeYear, query]);

  const loading = notices === null && error === null;
  const countLabel = loading ? 'Loading…' : `${filtered.length.toLocaleString('en-IN')} notice${filtered.length === 1 ? '' : 's'}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notices & circulars"
        description="Council notices, circulars and linked documents, grouped by year."
        meta={countLabel}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <SearchField
            id="notice-search"
            value={query}
            onChange={setQuery}
            placeholder="Search notices by title, date or link label"
            label="Search notices"
          />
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
        <EmptyState
          title={query.trim() ? `No notices match “${query.trim()}”` : 'No notices for this year'}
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
        <div
          ref={boxRef}
          className="overflow-x-hidden overflow-y-auto"
          style={maxHeight ? { maxHeight } : undefined}
        >
          <div className="hidden md:block">
            <div
              className="items-center border-b py-2 text-xs font-semibold uppercase text-[var(--t-muted)]"
              style={{
                display: 'grid',
                gridTemplateColumns: '112px 1fr',
                gap: 12,
                borderColor: 'var(--t-border-soft)',
                letterSpacing: '0.5px',
              }}
            >
              <span>Date</span>
              <span>Title / description &amp; links</span>
            </div>
            {filtered.map((n, i) => (
              <div
                key={i}
                className="text-[0.875rem]"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '112px 1fr',
                  columnGap: 12,
                  rowGap: 6,
                  alignItems: 'start',
                  padding: '12px 0',
                  borderBottom: '1px solid var(--t-surface)',
                }}
              >
                <span className="tabular-nums text-[var(--t-muted)]">{fmtDate(n.date)}</span>
                <span className="text-[var(--t-ink)]" style={{ minWidth: 0 }}>{n.title}</span>
                <span aria-hidden="true" />
                <span className="flex flex-wrap items-center gap-1.5" style={{ minWidth: 0 }}>
                  <LinkChips links={n.links} />
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 md:hidden">
            {filtered.map((n, i) => (
              <div
                key={i}
                className="rounded-xl border border-[var(--t-border)] p-3"
                style={{ background: 'var(--t-surface-3)' }}
              >
                <div className="text-xs tabular-nums text-[var(--t-muted)]">{fmtDate(n.date)}</div>
                <div className="mt-0.5 text-[0.875rem] font-medium text-[var(--t-ink)]">{n.title}</div>
                {n.links?.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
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
