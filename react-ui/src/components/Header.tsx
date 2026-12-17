/**
 * Site header: compact sticky bar with the tri-colour wordmark, primary
 * navigation pills, a slim Live / freshness status badge and the theme toggle.
 * Registry statistics live on the Search page.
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

const STATUS_CONFIG: Record<ConnectionStatus, { bg: string; border: string; dot: string }> = {
  Live: { bg: 'rgba(0,204,102,0.09)', border: 'rgba(0,204,102,0.35)', dot: '#00cc66' },
  Busy: { bg: 'rgba(239,68,68,0.07)', border: 'rgba(239,68,68,0.32)', dot: '#ef4444' },
  Offline: { bg: 'rgba(239,68,68,0.07)', border: 'rgba(239,68,68,0.32)', dot: '#ef4444' },
};

function initialMode(): 'light' | 'dark' {
  // /mode-init.js has already applied the class before first paint.
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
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
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#111827' : '#00cc66');
  }, [mode]);

  const { status, lastSyncIso, freshness } = snapshot;
  const statusConfig = STATUS_CONFIG[status];
  const stale = freshness.state === 'stale';
  const statusDot = stale ? '#ef4444' : statusConfig.dot;
  const freshnessText = lastSyncIso ? freshness.label || 'just now' : '';
  const lastSyncTitle = lastSyncIso ? `Last sync: ${formatIstTimestamp(lastSyncIso)}` : 'Waiting for registry status';

  const activeKey =
    route === 'registry' ? 'search' : route === 'notices' ? 'notice' : route === 'dispatch' ? 'dispatch' : '';

  return (
    <header
      className="sticky top-0 z-50 border-b backdrop-blur-xl"
      style={{
        background: 'color-mix(in srgb, var(--t-bg) 88%, transparent)',
        borderColor: 'var(--t-border)',
      }}
    >
      <div className="container-page">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-0 py-2 md:h-16 md:flex-nowrap md:py-0">
          <Link
            href={ROUTE_HREF.registry}
            className="flex shrink-0 items-center gap-2.5 rounded-lg no-underline"
            title="TGPC RPh Index — home"
          >
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[0.8rem] font-black leading-none"
              style={{ background: '#00cc66', color: '#111827' }}
              aria-hidden="true"
            >
              Rx
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-[1.15rem] font-bold tracking-tight" style={{ whiteSpace: 'nowrap' }}>
                <span style={{ color: '#00cc66' }}>TGPC</span>{' '}
                <span style={{ color: '#ef4444' }}>RPh</span>{' '}
                <span style={{ color: '#9ca3af' }}>Index</span>
              </span>
              <span className="mt-0.5 hidden text-[0.65rem] font-medium tracking-wide text-[var(--t-muted)] sm:block">
                Open-source pharmacist registry
              </span>
            </span>
          </Link>

          {/* Primary navigation */}
          <nav
            aria-label="Primary"
            className="order-3 -mx-4 flex w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto border-t px-4 py-1.5 md:order-none md:mx-0 md:flex-1 md:justify-center md:border-t-0 md:px-0 md:py-0"
            style={{ borderColor: 'var(--t-border)', scrollbarWidth: 'none' }}
          >
            <div
              className="flex items-center gap-1 rounded-full border p-1"
              style={{ borderColor: 'var(--t-border)', background: 'var(--t-surface-2)' }}
            >
              {NAV.map((item) => {
                const on = item.key === activeKey;
                return (
                  <Link
                    key={item.key}
                    href={ROUTE_HREF[item.route]}
                    data-tab={item.key}
                    aria-current={on ? 'page' : undefined}
                    className="nav-pill"
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            <span
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-2.5 text-[0.7rem] font-semibold"
              style={{
                background: statusConfig.bg,
                borderColor: statusConfig.border,
                color: 'var(--t-ink)',
              }}
              title={lastSyncTitle}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: statusDot }}
                aria-hidden="true"
              />
              {status}
              {freshnessText ? (
                <span
                  className="hidden items-center gap-1 font-normal sm:inline-flex"
                  style={{ color: 'var(--t-ink-soft)' }}
                >
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{freshnessText}</span>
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
