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
    <div className="space-y-3 py-8" aria-busy="true">
      {[70, 88, 55].map((w, i) => (
        <div key={i} className="skeleton h-4" style={{ width: `${w}%` }} />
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
        style={{ background: 'var(--t-card)', color: 'var(--t-ink)' }}
      >
        Skip to main content
      </a>

      <Header snapshot={snapshot} />

      <main id="main-content" className="container-page flex-1 pb-12 pt-6 sm:pt-8">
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
        className="mt-auto w-full border-t"
        style={{ background: 'var(--t-card)', borderColor: 'var(--t-border)' }}
      >
        <div className="container-page py-6 sm:py-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex max-w-3xl gap-3">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: 'var(--t-danger)' }}
                aria-hidden="true"
              />
              <p className="text-xs leading-relaxed text-[var(--t-muted)]" style={{ textWrap: 'pretty' }}>
                <span className="font-semibold text-[var(--t-ink)]">Disclaimer — </span>
                This is an unofficial, third-party tool not affiliated with TGPC or any government body. Data is for
                reference only — verify all information from official sources before use. Users assume all risk. No
                warranty as to accuracy, completeness, or timeliness. No liability for errors, omissions, or actions
                taken based on this content. Operated under fair dealing (Indian Copyright Act, 1957, Section 52).
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-1 text-xs text-[var(--t-muted)] lg:text-right">
              <span className="font-semibold text-[var(--t-ink)]">
                TGPC RPh Index © {new Date().getFullYear()}
              </span>
              <span>Unofficial public index · Open source</span>
            </div>
          </div>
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
