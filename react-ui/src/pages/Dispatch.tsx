import { useEffect, useMemo, useState } from 'react';
import { FilePdfIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';
import { Input } from '@cloudflare/kumo';
import PageHeader from '../components/PageHeader';
import YearTabs from '../components/YearTabs';
import NoticePanel from '../components/NoticePanel';
import { DISPATCH_FILES, parseDispatchName, type DispatchFile } from '../data/dispatch';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PAGE_SIZE = 40;

interface Parsed extends DispatchFile {
  d: string;
  mo: string;
  y: string;
  time: number;
}

function parse(f: DispatchFile): Parsed | null {
  const p = parseDispatchName(f.name);
  return p ? { ...f, d: p.d, mo: p.mo, y: p.y, time: p.date.getTime() } : null;
}

const fmt = (f: Parsed) => `${f.d} ${MONTHS[+f.mo - 1]} ${f.y}`;
const kb = (bytes?: number) => (bytes ? `${Math.round(bytes / 1024)} KB` : '');

export default function Dispatch() {
  const files = useMemo(
    () =>
      DISPATCH_FILES.map(parse)
        .filter((f): f is Parsed => f !== null)
        .sort((a, b) => b.time - a.time),
    []
  );

  const years = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of files) counts.set(f.y, (counts.get(f.y) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => +b[0] - +a[0])
      .map(([year, count]) => ({ year, count }));
  }, [files]);

  const [year, setYear] = useState(years[0]?.year ?? '');
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);

  // A tab or query change invalidates what is visible — back to one page.
  useEffect(() => setVisible(PAGE_SIZE), [year, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      if (f.y !== year) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || fmt(f).toLowerCase().includes(q);
    });
  }, [files, year, query]);

  const shown = filtered.slice(0, visible);
  const remaining = filtered.length - shown.length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
      <PageHeader
        title="Dispatch list"
        description="Dispatch lists published by the council, newest first. Each entry is the PDF issued on that date."
        meta={
          <span className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            {files.length} files · {years.length} years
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
          placeholder="Search files"
          aria-label="Search dispatch files"
          autoComplete="off"
          className="w-full pl-9"
        />
      </div>

      <YearTabs years={years} value={year} onChange={setYear} label="Year" />

      <div className="mt-4">
        {filtered.length === 0 ? (
          <NoticePanel
            title="No dispatch files match"
            body={
              query.trim()
                ? `Nothing in ${year} matches “${query.trim()}”. Try another year or the date as DD Mon YYYY.`
                : 'No dispatch lists were published this year.'
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {shown.map((f) => (
                <a
                  key={f.name}
                  href={`/mock/dispatch/${f.name}`}
                  target="_blank"
                  rel="noopener"
                  title="Mock link — prototype data"
                  className="flex items-center gap-2.5 rounded-[6px] border border-kumo-hairline p-3 text-kumo-default no-underline transition-colors hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
                >
                  <FilePdfIcon size={20} className="shrink-0 text-kumo-subtle" />
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-[0.12em] text-kumo-subtle">
                      Dispatch list
                    </div>
                    <div className="truncate text-[13px] font-medium text-kumo-strong">
                      {fmt(f)}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums text-kumo-subtle">
                      {kb(f.size)}
                      {f.stale && (
                        <span className="rounded-[3px] bg-tgpc-red-tint px-1 py-0.5 text-[10px] text-kumo-strong">
                          may be stale
                        </span>
                      )}
                    </div>
                  </div>
                </a>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] tabular-nums text-kumo-subtle">
                Showing {shown.length} of {filtered.length}
              </p>
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="rounded-full bg-kumo-fill px-4 py-2 text-[12px] font-medium text-kumo-strong transition-colors hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
                >
                  Load more · {remaining.toLocaleString('en-IN')} remaining
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
