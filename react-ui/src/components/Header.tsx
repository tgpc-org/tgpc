import { useEffect, useState } from 'react';
import { MoonIcon, SunIcon } from '@phosphor-icons/react';
import { Link, ROUTE_HREF, type Route } from '../lib/router';

const NAV: { label: string; route: Route }[] = [
  { label: 'Registry', route: 'registry' },
  { label: 'Notices', route: 'notices' },
  { label: 'Dispatch', route: 'dispatch' },
  { label: 'Admin', route: 'admin' },
];

export default function Header({ route }: { route: Route }) {
  const [mode, setMode] = useState<'light' | 'dark'>(() => {
    const stored = localStorage.getItem('tgpc-mode');
    if (stored === 'light' || stored === 'dark') return stored;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // `data-mode` is what app.css keys its dark tokens off, so one attribute
  // flips the whole palette.
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    try {
      localStorage.setItem('tgpc-mode', mode);
    } catch {
      /* private mode */
    }
  }, [mode]);

  return (
    <header className="sticky top-0 z-30 border-b border-kumo-hairline bg-kumo-base/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href={ROUTE_HREF.registry} className="flex items-center gap-2.5 no-underline">
          <span className="grid size-6 place-items-center rounded-[4px] bg-tgpc-green text-[11px] font-bold text-tgpc-ink">
            T
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-kumo-strong">
            RPh Index
          </span>
          <span className="hidden text-[13px] text-kumo-subtle lg:inline">
            Telangana State Pharmacy Council
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV.map((item) => {
            const on = item.route === route;
            return (
              <Link
                key={item.route}
                href={ROUTE_HREF[item.route]}
                aria-current={on ? 'page' : undefined}
                className={
                  on
                    ? 'border-b-2 border-tgpc-green px-2 py-4 text-[13px] font-medium text-kumo-strong no-underline'
                    : 'border-b-2 border-transparent px-2 py-4 text-[13px] text-kumo-subtle no-underline hover:text-kumo-strong'
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
            className="grid size-7 place-items-center rounded-[4px] text-kumo-subtle hover:bg-kumo-fill hover:text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
          >
            {mode === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
          </button>
        </div>
      </div>

      {/* Mobile: the nav moves to a second line instead of hiding. */}
      <nav
        className="flex items-center gap-1 overflow-x-auto border-t border-kumo-hairline px-4 [scrollbar-width:none] md:hidden"
        aria-label="Primary"
      >
        {NAV.map((item) => {
          const on = item.route === route;
          return (
            <Link
              key={item.route}
              href={ROUTE_HREF[item.route]}
              aria-current={on ? 'page' : undefined}
              className={
                on
                  ? 'shrink-0 border-b-2 border-tgpc-green px-2 py-2.5 text-[12px] font-medium text-kumo-strong no-underline'
                  : 'shrink-0 border-b-2 border-transparent px-2 py-2.5 text-[12px] text-kumo-subtle no-underline'
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
