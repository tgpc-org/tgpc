/**
 * Site header: sticky translucent top bar with brand mark, primary navigation
 * tabs, a compact Live / freshness indicator and the theme toggle.
 */
import { useEffect, useState } from 'react';
import { MoonIcon, SunIcon } from '@phosphor-icons/react';
import { Link, ROUTE_HREF, useRoute, type Route } from '../lib/router';
import { formatIstTimestamp } from '../lib/dates';
import type { RegistrySnapshot } from '../lib/useStats';
import type { ConnectionStatus } from '../lib/types';

const NAV: { label: string; route: Route; key: string }[] = [
  { label: 'Search', route: 'registry', key: 'search' },
  { label: 'Notices', route: 'notices', key: 'notice' },
  { label: 'Dispatch List', route: 'dispatch', key: 'dispatch' },
];

const STATUS_CONFIG: Record<ConnectionStatus, { bg: string; dot: string }> = {
  Live: { bg: 'rgba(6,118,71,0.1)', dot: '#067647' },
  Busy: { bg: 'rgba(217,45,32,0.08)', dot: '#d92d20' },
  Offline: { bg: 'rgba(217,45,32,0.08)', dot: '#d92d20' },
};

function initialMode(): 'light' | 'dark' {
  // /mode-init.js has already applied the class before first paint.
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function BrandMark() {
  return (
    <span
      className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] shadow-sm"
      style={{ background: 'linear-gradient(135deg, #00cc66 0%, #067647 100%)' }}
      aria-hidden="true"
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
        <path d="M7 2h4v5h5v4h-5v5H7v-5H2V7h5V2Z" fill="#ffffff" />
      </svg>
    </span>
  );
}

export default function Header({ snapshot }: { snapshot: RegistrySnapshot }) {
  const route = useRoute();
  const [mode, setMode] = useState<'light' | 'dark'>(initialMode);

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
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#0b1220' : '#f8fafc');
  }, [mode]);

  const { status, lastSyncIso, freshness } = snapshot;
  const statusConfig = STATUS_CONFIG[status];
  const stale = freshness.state === 'stale';
  const statusDot = stale ? '#d92d20' : statusConfig.dot;
  const freshnessText = lastSyncIso ? freshness.label || 'just now' : '';
  const lastSyncTitle = lastSyncIso ? `Last sync: ${formatIstTimestamp(lastSyncIso)}` : 'Waiting for registry status';
  const statusBg = stale ? 'rgba(217,45,32,0.08)' : statusConfig.bg;

  const activeKey =
    route === 'registry' ? 'search' : route === 'notices' ? 'notice' : route === 'dispatch' ? 'dispatch' : '';

  return (
    <header
      className="sticky top-0 z-50 border-b backdrop-blur-xl"
      style={{
        background: 'color-mix(in srgb, var(--t-bg) 82%, transparent)',
        borderColor: 'var(--t-border)',
      }}
    >
      <div className="container-page">
        <div className="flex flex-wrap items-center gap-x-4 md:h-16 md:flex-nowrap md:py-0">
          <div className="flex h-14 min-w-0 flex-1 items-center justify-between gap-3 md:flex-none md:justify-start">
            <Link
              href={ROUTE_HREF.registry}
              className="flex shrink-0 items-center gap-2.5 rounded-lg no-underline"
              title="TGPC RPh Index — home"
            >
              <BrandMark />
              <span className="flex min-w-0 flex-col leading-none">
                <span className="font-display text-[1.06rem] font-bold tracking-tight text-[var(--t-ink)]">
                  TGPC <span className="font-medium text-[var(--t-muted)]">RPh Index</span>
                </span>
                <span className="mt-0.5 hidden text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-[var(--t-muted)] sm:block">
                  Pharmacist registry
                </span>
              </span>
            </Link>

            {/* Mobile status + theme controls stay on the brand row */}
            <div className="flex shrink-0 items-center gap-2 md:hidden">
              <span
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[0.7rem] font-bold uppercase tracking-wide"
                style={{ background: statusBg, color: 'var(--t-ink)' }}
                title={lastSyncTitle}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: statusDot }}
                  aria-hidden="true"
                />
                {status}
              </span>
              <button
                type="button"
                onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
                aria-pressed={mode === 'dark'}
                aria-label="Toggle day and night mode"
                title={mode === 'dark' ? 'Switch to day mode' : 'Switch to night mode'}
                className="icon-btn"
              >
                {mode === 'dark' ? <SunIcon size={17} /> : <MoonIcon size={17} />}
              </button>
            </div>
          </div>

          {/* Primary navigation */}
          <nav
            aria-label="Primary"
            className="order-3 -mx-4 flex w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto border-t px-4 py-1.5 md:order-none md:mx-0 md:w-auto md:flex-1 md:border-t-0 md:px-0 md:py-0"
            style={{ borderColor: 'var(--t-border)', scrollbarWidth: 'none' }}
          >
            {NAV.map((item) => {
              const on = item.key === activeKey;
              return (
                <Link
                  key={item.key}
                  href={ROUTE_HREF[item.route]}
                  data-tab={item.key}
                  aria-current={on ? 'page' : undefined}
                  className="nav-tab"
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center gap-2 md:flex">
            <span
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.7rem] font-semibold tracking-wide text-[var(--t-ink)]"
              style={{ background: statusBg }}
              title={lastSyncTitle}
            >
              <span
                className="relative flex h-1.5 w-1.5 shrink-0"
                aria-hidden="true"
              >
                <span
                  className="absolute inline-flex h-full w-full rounded-full opacity-60"
                  style={{ background: statusDot }}
                />
                <span
                  className="relative inline-flex h-1.5 w-1.5 rounded-full"
                  style={{ background: statusDot }}
                />
              </span>
              {status}
              {freshnessText ? (
                <span
                  className="font-normal"
                  style={{ color: 'var(--t-muted)' }}
                >
                  · <span className="tabular-nums">{freshnessText}</span>
                </span>
              ) : null}
            </span>

            <button
              type="button"
              onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
              aria-pressed={mode === 'dark'}
              aria-label="Toggle day and night mode"
              title={mode === 'dark' ? 'Switch to day mode' : 'Switch to night mode'}
              className="icon-btn"
            >
              {mode === 'dark' ? <SunIcon size={17} /> : <MoonIcon size={17} />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
