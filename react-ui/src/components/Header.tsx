/**
 * Slim site header: tri-colour wordmark, compact Live/Freshness status pill,
 * theme toggle, and the Search / Notices / Dispatch List tabs. Registry
 * statistics live on the Search page where they have room to breathe.
 */
import { useEffect, useRef, useState } from 'react';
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

const TAB_CLASS =
  'inline-flex min-h-11 items-center whitespace-nowrap px-3 text-[0.75rem] font-bold uppercase tracking-wider no-underline transition-colors';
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

export default function Header({ snapshot }: { snapshot: RegistrySnapshot }) {
  const route = useRoute();
  const [mode, setMode] = useState<'light' | 'dark'>(initialMode);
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

  const { status, lastSyncIso, freshness } = snapshot;
  const statusConfig = STATUS_CONFIG[status];
  const stale = freshness.state === 'stale';
  const statusDot = stale ? '#ef4444' : statusConfig.dot;
  const freshnessText = lastSyncIso ? freshness.label || 'just now' : '';
  const lastSyncTitle = lastSyncIso ? `Last sync: ${formatIstTimestamp(lastSyncIso)}` : 'Waiting for registry status';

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
        <div className="flex items-center justify-between gap-3 py-1.5">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={ROUTE_HREF.registry}
              className="shrink-0 rounded no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-ink)]"
              title="TGPC RPh Index — home"
            >
              <span
                className="inline-flex items-center gap-1 text-[1.55rem] font-bold tracking-tight"
                style={{ color: 'var(--t-ink)', whiteSpace: 'nowrap' }}
              >
                <span style={{ color: '#00cc66' }}>TGPC</span>
                <span style={{ color: '#ef4444' }}>RPh</span>
                <span className="text-[#9ca3af]">Index</span>
              </span>
            </Link>
            <span
              className="hidden truncate text-xs font-medium md:inline"
              style={{ color: 'var(--t-muted)' }}
            >
              Open-Source TGPC Pharmacist Data
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[0.7rem] font-semibold"
              style={{
                background: statusConfig.bg,
                border: `1px solid ${statusConfig.border}`,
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
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-ink)]"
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
