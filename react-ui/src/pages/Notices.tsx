import { useMemo, useState } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { Input } from '@cloudflare/kumo';
import PageHeader from '../components/PageHeader';
import YearTabs from '../components/YearTabs';
import NoticePanel from '../components/NoticePanel';
import { NOTICES, type NoticeLink } from '../data/notices';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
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
      title="Mock link — prototype data"
      className={`inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium text-kumo-strong no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus ${
        pdf
          ? 'bg-tgpc-red-tint hover:bg-[rgba(239,68,68,0.16)]'
          : 'bg-tgpc-blue-tint hover:bg-[rgba(37,99,235,0.14)]'
      }`}
    >
      {pdf && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-tgpc-red" />}
      {link.label}
    </a>
  );
}

function Links({ links }: { links: NoticeLink[] }) {
  if (links.length === 0) return <span className="text-[12px] text-kumo-subtle">—</span>;
  return (
    <>
      {links.map((l, i) => (
        <LinkChip key={i} link={l} />
      ))}
    </>
  );
}

export default function Notices() {
  const years = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of NOTICES) counts.set(yearOf(n.date), (counts.get(yearOf(n.date)) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => +b[0] - +a[0])
      .map(([year, count]) => ({ year, count }));
  }, []);

  // No "all" tab, mirroring the live page: notices are browsed by year.
  const [year, setYear] = useState(years[0]?.year ?? '');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NOTICES.filter((n) => {
      if (yearOf(n.date) !== year) return false;
      if (!q) return true;
      return n.title.toLowerCase().includes(q) || fmtDate(n.date).toLowerCase().includes(q);
    });
  }, [year, query]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
      <PageHeader
        title="Notices"
        description="Circulars, orders and notifications issued by the Telangana State Pharmacy Council."
        meta={
          <span className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            {NOTICES.length} notices · {years.length} years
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

      <YearTabs years={years} value={year} onChange={setYear} label="Year" />

      <div className="mt-4">
        {rows.length === 0 ? (
          <NoticePanel
            title="No notices match"
            body={
              query.trim()
                ? `Nothing in ${year} matches “${query.trim()}”. Try another year or a shorter search.`
                : 'No notices were published this year.'
            }
          />
        ) : (
          <>
            {/* Desktop: one dense row per notice. */}
            <div className="hidden overflow-hidden rounded-[6px] border border-kumo-hairline md:block">
              <div className="grid grid-cols-[104px_1fr_auto] gap-3 border-b border-kumo-hairline bg-kumo-tint px-3 py-2 text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
                <span>Date</span>
                <span>Notice</span>
                <span className="text-right">Files</span>
              </div>
              {rows.map((n, i) => (
                <div
                  key={`${n.date}-${i}`}
                  className="grid grid-cols-[104px_1fr_auto] items-start gap-3 border-b border-kumo-hairline px-3 py-2.5 last:border-b-0"
                >
                  <span className="pt-0.5 text-[12px] tabular-nums text-kumo-subtle">
                    {fmtDate(n.date)}
                  </span>
                  <span className="text-[13px] leading-5 text-kumo-default">{n.title}</span>
                  <span className="flex max-w-[260px] flex-wrap items-center justify-end gap-1.5">
                    <Links links={n.links} />
                  </span>
                </div>
              ))}
            </div>

            {/* Mobile: stacked cards, same content. */}
            <ul className="divide-y divide-kumo-hairline overflow-hidden rounded-[6px] border border-kumo-hairline md:hidden">
              {rows.map((n, i) => (
                <li key={`${n.date}-${i}`} className="px-3 py-3">
                  <div className="text-[11px] tabular-nums text-kumo-subtle">{fmtDate(n.date)}</div>
                  <div className="mt-0.5 text-[13px] leading-5 text-kumo-default">{n.title}</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Links links={n.links} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
