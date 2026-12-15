/**
 * Site header — a faithful port of the earlier live shell
 * (`ui/src/routes/+layout.svelte`): tri-colour wordmark, Live/Busy/Offline
 * status pill with a ticking clock, the registry stats strip, and the
 * Search / Notices / Dispatch List tabs with the green slider underline.
 *
 * Stats are polled every 60s from `/api/stats` (the old realtime channel is
 * gone); the freshness label ticks with the poll. The theme toggle flips
 * the `.dark` class the `--t-*` tokens key off and persists to
 * `localStorage` (`tgpc-theme`, the old site's key).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { MoonIcon, SunIcon } from '@phosphor-icons/react';
import { Link, ROUTE_HREF, useRoute, type Route } from '../lib/router';
import { getStats } from '../lib/api';
import { formatIstTimestamp } from '../lib/dates';
import { freshnessFromHours } from '../lib/freshness';
import type { ConnectionStatus, Stats } from '../lib/types';
import StatsStrip from './StatsStrip';

const MONTHS_UPPER = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const NAV: { label: string; route: Route; key: string }[] = [
  { label: 'Search', route: 'registry', key: 'search' },
  { label: 'Notices', route: 'notices', key: 'notice' },
  { label: 'Dispatch List', route: 'dispatch', key: 'dispatch' },
];

const TAB_CLASS =
  'whitespace-nowrap px-3 py-2.5 text-[0.75rem] font-bold uppercase tracking-wider no-underline transition-colors';
const TAB_DIVIDER = 'select-none px-1 text-[0.75rem] font-light';

const STATUS_CONFIG: Record<ConnectionStatus, { bg: string; border: string; dot: string }> = {
  Live: { bg: 'rgba(0,204,102,0.08)', border: 'rgba(0,204,102,0.35)', dot: '#00cc66' },
  Busy: { bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.35)', dot: '#ef4444' },
  Offline: { bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.35)', dot: '#ef4444' },
};

function initialMode(): 'light' | 'dark' {
  // /mode-init.js has already applied the class before first paint.
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function Clock({ now }: { now: Date }) {
  const dateStr = `${String(now.getDate()).padStart(2, '0')} ${MONTHS_UPPER[now.getMonth()]} ${now.getFullYear()}`;
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  return (
    <span className="whitespace-nowrap tabular-nums">
      {dateStr} {timeStr}
    </span>
  );
}

export default function Header() {
  const route = useRoute();
  const [mode, setMode] = useState<'light' | 'dark'>(initialMode);
  const [status, setStatus] = useState<ConnectionStatus>('Busy');
  const [stats, setStats] = useState<Stats | null>(null);
  const [lastSyncIso, setLastSyncIso] = useState('');
  const [now, setNow] = useState(() => new Date());
  const navRef = useRef<HTMLElement | null>(null);
  const [slider, setSlider] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  // Theme: `.dark` on <html> is what the --t-* tokens key off.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    try {
      localStorage.setItem('tgpc-theme', mode);
      localStorage.setItem('tgpc-mode', mode);
    } catch {
      /* private mode */
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#111827' : '#00cc66');
  }, [mode]);

  // Ticking clock (1s) — also keeps the freshness label current.
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Stats snapshot: first load, then a 60s poll. A failed poll with no
  // payload yet reads Offline; a failed poll after a good one keeps the
  // last numbers on screen (the old shell's SSR behaviour).
  const loadSnapshot = useCallback(async () => {
    const payload = await getStats();
    if (!payload) {
      setStatus((prev) => (prev === 'Live' ? prev : 'Offline'));
      return;
    }
    if (payload.stats) {
      setStats(payload.stats);
      setStatus('Live');
    } else {
      setStatus((prev) => (prev === 'Live' ? prev : 'Offline'));
    }
    if (payload.lastSync) setLastSyncIso(payload.lastSync);
  }, []);

  useEffect(() => {
    void loadSnapshot();
    const timer = window.setInterval(() => {
      void loadSnapshot();
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadSnapshot]);

  const hours = lastSyncIso ? Math.max(0, (now.getTime() - Date.parse(lastSyncIso)) / 3_600_000) : null;
  const freshness = freshnessFromHours(hours);
  const statusConfig = STATUS_CONFIG[status];

  // Slider geometry is measured (not derived from a stored string) so it also
  // follows window resizes and font loading. Pages outside the three tabs
  // (admin) hide it instead of parking it under the last tab.
  const activeKey =
    route === 'registry' ? 'search' : route === 'notices' ? 'notice' : route === 'dispatch' ? 'dispatch' : '';

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !activeKey) {
      setSlider({ left: 0, width: 0, ready: false });
      return;
    }
    const measure = () => {
      const el = nav.querySelector<HTMLElement>(`[data-tab="${activeKey}"]`);
      if (!el) {
        setSlider({ left: 0, width: 0, ready: false });
        return;
      }
      setSlider({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeKey]);

  return (
    <header
      className="sticky top-0 z-50 border-b"
      style={{ background: 'var(--t-bg)', borderColor: 'var(--t-border)' }}
    >
      <div className="w-full px-3 sm:px-5">
        {/* Brand row */}
        <div className="flex items-center justify-between gap-3 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <Link href={ROUTE_HREF.registry} className="shrink-0 no-underline" title="TGPC RPh Index — home">
              <span
                className="inline-flex items-center gap-1 text-[1.65rem] font-bold tracking-tight"
                style={{ color: 'var(--t-ink)', whiteSpace: 'nowrap' }}
              >
                <span style={{ color: '#00cc66' }}>TGPC</span>
                <span style={{ color: '#ef4444' }}>RPh</span>
                <span className="text-[#9ca3af]">Index</span>
              </span>
            </Link>
            <span
              className="hidden truncate text-[0.75rem] font-medium md:inline"
              style={{ color: 'var(--t-muted)' }}
            >
              Open-Source TGPC Pharmacist Data
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[0.7rem] font-semibold"
              style={{
                background: statusConfig.bg,
                border: `1px solid ${statusConfig.border}`,
                color: 'var(--t-ink)',
              }}
              title="Live data status"
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: statusConfig.dot }}
                aria-hidden="true"
              />
              {status}
              {status !== 'Offline' && (
                <span
                  className="hidden items-center gap-1.5 font-normal lg:inline-flex"
                  style={{ color: 'var(--t-ink-soft)' }}
                >
                  <span aria-hidden="true">·</span>
                  <span className="text-[0.75rem]">
                    <Clock now={now} />
                  </span>
                </span>
              )}
            </span>

            <button
              type="button"
              onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
              aria-pressed={mode === 'dark'}
              aria-label="Toggle day and night mode"
              title={mode === 'dark' ? 'Switch to day mode' : 'Switch to night mode'}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors"
              style={{
                borderColor: 'var(--t-border)',
                background: 'var(--t-surface-2)',
                color: 'var(--t-muted)',
              }}
            >
              {mode === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>
          </div>
        </div>

        <StatsStrip
          stats={stats}
          lastSync={formatIstTimestamp(lastSyncIso)}
          freshnessLabel={freshness.label}
          stale={freshness.state === 'stale'}
          statusDot={statusConfig.dot}
        />

        {/* Primary navigation */}
        <nav
          ref={navRef}
          aria-label="Primary"
          className="relative -mx-3 flex items-center gap-1 overflow-x-auto border-t px-3 sm:-mx-5 sm:px-5"
          style={{ borderColor: 'var(--t-border)', scrollbarWidth: 'none' }}
        >
          {NAV.map((item, i) => {
            const on = item.key === activeKey;
            return (
              <span key={item.key} className="flex items-center gap-1">
                {i > 0 && (
                  <span aria-hidden="true" className={TAB_DIVIDER} style={{ color: 'var(--t-border-soft)' }}>
                    /
                  </span>
                )}
                <Link
                  href={ROUTE_HREF[item.route]}
                  data-tab={item.key}
                  aria-current={on ? 'page' : undefined}
                  className={TAB_CLASS}
                  style={{ color: on ? 'var(--t-ink)' : 'var(--t-muted)' }}
                >
                  {item.label}
                </Link>
              </span>
            );
          })}

          {slider.ready && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                height: 2,
                borderRadius: 1,
                background: '#00cc66',
                transition: 'transform 0.25s ease-out, width 0.25s ease-out',
                willChange: 'transform, width',
                transform: `translateX(${slider.left}px)`,
                width: slider.width,
              }}
            />
          )}
        </nav>
      </div>
    </header>
  );
}
