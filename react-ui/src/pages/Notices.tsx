import { useEffect, useMemo, useState } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { Input, SkeletonLine } from '@cloudflare/kumo';
import PageHeader from '../components/PageHeader';
import YearTabs from '../components/YearTabs';
import NoticePanel from '../components/NoticePanel';
import { fetchNotices } from '../lib/api';
import { parseYearQuery, yearQueryParams } from '../lib/query';
import { navigate, useSearchParams } from '../lib/router';
import type { Notice, NoticeLink } from '../lib/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const yearOf = (iso: string) => iso.slice(0, 4);
const isPdf = (url: string) => /\.pdf(?:\?.*)?$/i.test(url);

function LinkChip({ link }: { link: NoticeLink }) {
  const pdf = isPdf(link.url);
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-1.5 rounded-[4px] border border-kumo-hairline px-2 py-1 text-[11px] font-medium text-kumo-strong no-underline transition-colors hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
    >
      <span
        className={`inline-block size-1.5 rounded-full ${pdf ? 'bg-tgpc-red' : 'bg-tgpc-blue'}`}
        aria-hidden="true"
      />
      {link.label || (pdf ? 'PDF' : 'Link')}
    </a>
  );
}

export default function Notices() {
  const sp = useSearchParams();
  const initial = parseYearQuery(sp);

  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState(initial.year);
  const [query, setQuery] = useState(initial.q);

  useEffect(() => {
    let cancelled = false;
    fetchNotices()
      .then((rows) => {
        if (!cancelled) setNotices(rows);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the URL canonical so a year/search view is shareable.
  useEffect(() => {
    navigate(`/notice?${yearQueryParams({ year, q: query }).toString()}`, { replace: true });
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

  const activeYear = year || years[0]?.year || '';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (notices ?? []).filter((n) => {
      if (yearOf(n.date) !== activeYear) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.date.includes(q) ||
        (n.links ?? []).some((l) => l.label.toLowerCase().includes(q))
      );
    });
  }, [notices, activeYear, query]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
      <PageHeader
        title="Notices"
        description="Circulars, guidelines and notices published by the Telangana State Pharmacy Council, newest first."
        meta={
          <span className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            {notices ? `${notices.length} notices` : 'Loading…'}
          </span>
        }
      />

      <div className="relative mt-4">
        <MagnifyingGlassIcon
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-kumo-subtle"
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notices"
          aria-label="Search notices"
          autoComplete="off"
          className="w-full pl-9"
        />
      </div>

      {notices && <YearTabs years={years} value={activeYear} onChange={setYear} label="Year" />}

      <div className="mt-4">
        {failed ? (
          <NoticePanel
            title="Notices unavailable"
            body="The council notice list could not be loaded. Please try again shortly."
            action={
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-3 rounded-[4px] border border-kumo-line bg-kumo-base px-2.5 py-1 text-[12px] font-medium text-kumo-strong hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
              >
                Retry
              </button>
            }
          />
        ) : notices === null ? (
          <ul className="divide-y divide-kumo-hairline overflow-hidden rounded-[6px] border border-kumo-hairline">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="px-4 py-3">
                <SkeletonLine className="h-[14px] w-[45%]" />
                <div className="mt-2">
                  <SkeletonLine className="h-[12px] w-[24%]" />
                </div>
              </li>
            ))}
          </ul>
        ) : filtered.length === 0 ? (
          <NoticePanel
            title="No notices match"
            body={
              query.trim()
                ? `Nothing in ${activeYear} matches “${query.trim()}”.`
                : 'No notices were published this year.'
            }
          />
        ) : (
          <ul className="divide-y divide-kumo-hairline overflow-hidden rounded-[6px] border border-kumo-hairline">
            {filtered.map((n) => (
              <li key={`${n.date}-${n.title}`} className="px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <time
                    dateTime={n.date}
                    className="shrink-0 font-mono text-[11px] tabular-nums text-kumo-subtle"
                  >
                    {fmtDate(n.date)}
                  </time>
                  <p className="min-w-0 flex-1 text-[13px] font-medium text-kumo-strong">
                    {n.title}
                  </p>
                </div>
                {n.links && n.links.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {n.links.map((l) => (
                      <LinkChip key={l.url} link={l} />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
