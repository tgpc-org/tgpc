/**
 * Notices page: visible page header, search, year tabs with counts, a desktop
 * date/title list, and mobile cards. Year/search mirror to the URL
 * (`?year=&q=`).
 */
import { useEffect, useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import SearchField from '../components/SearchField';
import YearTabs from '../components/YearTabs';
import LoadError from '../components/LoadError';
import EmptyState from '../components/EmptyState';
import { fetchNotices, type ApiFailure } from '../lib/api';
import { MONTHS } from '../lib/dates';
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
    return <span style={{ color: 'var(--t-faint)' }}>—</span>;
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
            className={`notice-link ${pdf ? 'is-pdf' : ''}`}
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
    <div className="flex h-full min-h-0 flex-col gap-3 sm:gap-4">
      <PageHeader
        eyebrow="Council publications"
        title="Notices & circulars"
        description="Council notices, circulars and linked documents, grouped by year."
        meta={countLabel}
      />

      <div className="card shrink-0 space-y-3.5 p-3.5 sm:p-4">
        <SearchField
          id="notice-search"
          value={query}
          onChange={setQuery}
          placeholder="Search notices…"
          label="Search notices"
        />
        <YearTabs years={years} value={activeYear} onChange={setYear} />
      </div>

      {loading ? (
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <div className="card space-y-4 p-5" aria-busy="true">
            {SKELETON_WIDTHS.map((w, i) => (
              <div key={i} className="skeleton h-4" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          <LoadError failure={error} subject="Notices" onRetry={() => setAttempt((n) => n + 1)} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        <EmptyState
          title={query.trim() ? `No notices match “${query.trim()}”` : 'No notices for this year'}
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
        <div className="table-shell animate-fade-up flex min-h-0 flex-1 flex-col">
          <div className="hidden min-h-0 flex-1 overflow-y-auto md:block">
            <div
              className="sticky top-0 z-10 items-center border-b px-5 py-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.07em] text-[var(--t-muted)]"
              style={{
                display: 'grid',
                gridTemplateColumns: '132px 1fr',
                gap: 16,
                borderColor: 'var(--t-border)',
                background: 'var(--t-surface-2)',
              }}
            >
              <span>Date</span>
              <span>Title / description &amp; links</span>
            </div>
            {filtered.map((n, i) => (
              <div
                key={i}
                className="transition-colors hover:bg-[var(--t-surface-2)]"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '132px 1fr',
                  columnGap: 16,
                  rowGap: 8,
                  alignItems: 'start',
                  padding: '16px 20px',
                  borderBottom: i < filtered.length - 1 ? '1px solid var(--t-border)' : 'none',
                }}
              >
                <span className="font-mono text-[0.72rem] tabular-nums text-[var(--t-muted)]">{fmtDate(n.date)}</span>
                <span className="text-[0.9rem] font-medium leading-snug text-[var(--t-ink)]" style={{ minWidth: 0 }}>
                  {n.title}
                </span>
                <span aria-hidden="true" />
                <span className="flex flex-wrap items-center gap-1.5" style={{ minWidth: 0 }}>
                  <LinkChips links={n.links} />
                </span>
              </div>
            ))}
          </div>

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3 md:hidden">
            {filtered.map((n, i) => (
              <div
                key={i}
                className="rounded-xl border p-3.5"
                style={{ background: 'var(--t-surface-2)', borderColor: 'var(--t-border)' }}
              >
                <div className="font-mono text-[0.7rem] tabular-nums text-[var(--t-muted)]">{fmtDate(n.date)}</div>
                <div className="mt-1.5 text-[0.9rem] font-medium leading-snug text-[var(--t-ink)]">{n.title}</div>
                {n.links?.length ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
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
