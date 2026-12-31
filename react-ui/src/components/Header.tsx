/**
 * Site header: brand on the top-left with the always-visible registry stats
 * block anchored top-right, and a slim navigation row underneath carrying the
 * primary tabs plus the day/night theme toggle.
 */
import { useEffect, useState } from 'react';
import { MoonIcon, SignOutIcon, SunIcon } from '@phosphor-icons/react';
import HeaderStats from './HeaderStats';
import { Link, ROUTE_HREF, useRoute, type Route } from '../lib/router';
import type { RegistrySnapshot } from '../lib/useStats';
import { getAuthSession, portalSignOut, type AuthUser } from '../lib/api';

const NAV: { label: string; route: Route; key: string }[] = [
  { label: 'Search', route: 'registry', key: 'search' },
  { label: 'Notices', route: 'notices', key: 'notice' },
  { label: 'Dispatch List', route: 'dispatch', key: 'dispatch' },
];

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
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAuthSession().then((u) => {
      if (cancelled) return;
      setUser(u);
      setSessionReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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

  const activeKey =
    route === 'registry' ? 'search' : route === 'notices' ? 'notice' : route === 'dispatch' ? 'dispatch' : '';

  // Public archive pages show only public options until a session is confirmed.
  const navItems = user ? NAV : NAV.filter((item) => item.route !== 'registry');
  const homeHref = user ? ROUTE_HREF.registry : ROUTE_HREF.notices;

  return (
    <header
      className="z-50 shrink-0 border-b backdrop-blur-xl"
      style={{
        background: 'color-mix(in srgb, var(--t-bg) 82%, transparent)',
        borderColor: 'var(--t-border)',
      }}
    >
      <div className="container-page">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
          <Link
            href={homeHref}
            className="flex shrink-0 items-center gap-2.5 rounded-lg no-underline"
            title={user ? 'TGPC RPh Index — home' : 'TGPC RPh Index — notices'}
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

          <HeaderStats snapshot={snapshot} interactive={user !== null} />
        </div>

        <div
          className="flex items-center gap-2 border-t py-1"
          style={{ borderColor: 'var(--t-border)' }}
        >
          <nav
            aria-label="Primary"
            className="-mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1"
            style={{ scrollbarWidth: 'none' }}
          >
            {navItems.map((item) => {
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

          {user ? (
            <button
              type="button"
              onClick={() => {
                void portalSignOut().then(() => window.location.assign('/login'));
              }}
              aria-label="Sign out"
              title={`Sign out of ${user.email}`}
              className="icon-btn h-8 w-8 rounded-lg"
            >
              <SignOutIcon size={16} />
            </button>
          ) : sessionReady ? (
            <Link href="/login" className="btn btn-soft h-8 px-2.5 text-xs" aria-label="Sign in">
              Sign in
            </Link>
          ) : null}

          <button
            type="button"
            onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
            aria-pressed={mode === 'dark'}
            aria-label="Toggle day and night mode"
            title={mode === 'dark' ? 'Switch to day mode' : 'Switch to night mode'}
            className="icon-btn h-8 w-8 rounded-lg"
          >
            {mode === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}
