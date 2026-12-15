import { useEffect, useMemo, useState } from 'react';
import { FilePdfIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';
import { Input, SkeletonLine } from '@cloudflare/kumo';
import PageHeader from '../components/PageHeader';
import YearTabs from '../components/YearTabs';
import NoticePanel from '../components/NoticePanel';
import { fetchDispatchFiles } from '../lib/api';
import { dispatchFileUrl } from '../lib/dispatchNames';
import type { DispatchFile } from '../lib/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PAGE_SIZE = 40;

interface Dated extends DispatchFile {
  time: number;
}

function fmt(f: DispatchFile): string {
  const p = f.parsed;
  if (!p) return f.name.replace(/\.pdf$/i, '');
  return `${p.d} ${MONTHS[Number(p.mo) - 1]} ${p.y}`;
}

const kb = (bytes?: number) => (bytes ? `${Math.round(bytes / 1024)} KB` : '');

export default function Dispatch() {
  const [files, setFiles] = useState<DispatchFile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState('');
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    let cancelled = false;
    fetchDispatchFiles()
      .then((rows) => {
        if (!cancelled) setFiles(rows);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Newest first — the listing API sorts by name, not date, so it is re-sorted
  // here once the parsed date exists.
  const dated = useMemo<Dated[]>(
    () =>
      (files ?? [])
        .map((f) => ({ ...f, time: f.parsed?.date.getTime() ?? 0 }))
        .sort((a, b) => b.time - a.time),
    [files],
  );

  const years = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of dated) {
      const y = f.parsed?.y;
      if (y) counts.set(y, (counts.get(y) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([y, count]) => ({ year: y, count }));
  }, [dated]);

  const activeYear = year || years[0]?.year || '';

  useEffect(() => setVisible(PAGE_SIZE), [activeYear, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dated.filter((f) => {
      if (f.parsed?.y !== activeYear) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || fmt(f).toLowerCase().includes(q);
    });
  }, [dated, activeYear, query]);

  const shown = filtered.slice(0, visible);
  const remaining = filtered.length - shown.length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
      <PageHeader
        title="Dispatch list"
        description="Dispatch lists published by the council, newest first. Each entry is the PDF issued on that date."
        meta={
          <span className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            {files ? `${dated.length} files · ${years.length} years` : 'Loading…'}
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

      {files && <YearTabs years={years} value={activeYear} onChange={setYear} label="Year" />}

      <div className="mt-4">
        {failed ? (
          <NoticePanel
            title="Dispatch list unavailable"
            body="The dispatch listing could not be loaded. Please try again shortly."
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
        ) : files === null ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-[6px] border border-kumo-hairline p-3">
                <SkeletonLine className="h-[12px] w-[70%]" />
                <div className="mt-2">
                  <SkeletonLine className="h-[14px] w-[50%]" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <NoticePanel
            title="No dispatch files match"
            body={
              query.trim()
                ? `Nothing in ${activeYear} matches “${query.trim()}”. Try another year or the date as DD Mon YYYY.`
                : 'No dispatch lists were published this year.'
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {shown.map((f) => (
                <a
                  key={f.name}
                  href={dispatchFileUrl(f.name)}
                  target="_blank"
                  rel="noopener"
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
