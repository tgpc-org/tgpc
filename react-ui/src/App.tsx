import { Suspense, lazy, useEffect, useState } from 'react';
import Header from './components/Header';
import Registry from './pages/Registry';
import { useRoute } from './lib/router';
import { useStats } from './lib/useStats';

// Route-level code splitting: the registry is the landing page and stays in
// the initial bundle; notices, dispatch and the (heaviest) admin load on
// first navigation so first paint pays only for what it renders.
const Notices = lazy(() => import('./pages/Notices'));
const Dispatch = lazy(() => import('./pages/Dispatch'));
const Admin = lazy(() => import('./pages/Admin'));
// The drawer (Radix Dialog + profile fetch) loads on first row activation.
const RecordDrawer = lazy(() => import('./components/RecordDrawer'));

const TITLES: Record<ReturnType<typeof useRoute>, string> = {
  registry: 'TGPC RPh Index',
  notices: 'Notices — TGPC RPh Index',
  dispatch: 'Dispatch List — TGPC RPh Index',
  admin: 'Admin — TGPC RPh Index',
};

function RouteFallback() {
  return (
    <div className="space-y-3 py-6" aria-busy="true">
      {[70, 88, 55].map((w, i) => (
        <div key={i} className="skeleton h-4 animate-pulse" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

export default function App() {
  const route = useRoute();
  const snapshot = useStats();
  // Held here (not in Registry) so the profile survives a route change.
  const [openReg, setOpenReg] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = TITLES[route];
  }, [route]);

  return (
    <div className="app-backdrop flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:px-3 focus:py-2 focus:font-bold focus:no-underline"
        style={{ background: 'var(--t-surface-2)', color: 'var(--t-ink)' }}
      >
        Skip to main content
      </a>

      <Header snapshot={snapshot} />

      <main
        id="main-content"
        className="container-page flex-1 pb-6 pt-5 sm:pb-24 sm:pt-7 lg:pb-28"
      >
        {route === 'registry' ? (
          <Registry onOpen={setOpenReg} snapshot={snapshot} />
        ) : (
          <Suspense fallback={<RouteFallback />}>
            {route === 'notices' ? (
              <Notices />
            ) : route === 'dispatch' ? (
              <Dispatch />
            ) : (
              <Admin />
            )}
          </Suspense>
        )}
      </main>

      <footer
        className="relative z-40 mt-6 w-full border-t text-[0.68rem] leading-snug sm:fixed sm:bottom-0 sm:left-0 sm:mt-0"
        style={{
          background: 'color-mix(in srgb, var(--t-bg) 92%, transparent)',
          backdropFilter: 'blur(10px)',
          borderColor: 'var(--t-border)',
          color: 'var(--t-muted)',
          paddingBottom: 'calc(0.35rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="container-page flex flex-col justify-between gap-1.5 py-2 sm:flex-row sm:items-center sm:gap-6">
          <span className="flex-1" style={{ textWrap: 'pretty' }}>
            <span
              className="mr-1.5 inline-flex items-center gap-1.5 align-baseline text-[0.68rem] font-bold uppercase tracking-wide"
              style={{ color: 'var(--t-ink)' }}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: '#ef4444' }} />
              Disclaimer
            </span>
            {' — This is an unofficial, third-party tool not affiliated with TGPC or any government body. Data is for reference only — verify all information from official sources before use. Users assume all risk. No warranty as to accuracy, completeness, or timeliness. No liability for errors, omissions, or actions taken based on this content. Operated under fair dealing (Indian Copyright Act, 1957, Section 52).'}
          </span>
          <span className="shrink-0 whitespace-nowrap font-semibold" style={{ color: 'var(--t-ink)' }}>
            TGPC RPh Index © {new Date().getFullYear()}
          </span>
        </div>
      </footer>

      {openReg ? (
        <Suspense fallback={null}>
          <RecordDrawer reg={openReg} onClose={() => setOpenReg(null)} />
        </Suspense>
      ) : null}
    </div>
  );
}
