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
const Login = lazy(() => import('./pages/Login'));
// The drawer (Radix Dialog + profile fetch) loads on first row activation.
const RecordDrawer = lazy(() => import('./components/RecordDrawer'));

const TITLES: Record<ReturnType<typeof useRoute>, string> = {
  registry: 'TGPC RPh Index',
  notices: 'Notices — TGPC RPh Index',
  dispatch: 'Dispatch List — TGPC RPh Index',
  admin: 'Admin — TGPC RPh Index',
  login: 'Sign in — TGPC RPh Index',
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

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = TITLES[route];
  }, [route]);

  if (route === 'login') {
    return (
      <Suspense fallback={null}>
        <Login />
      </Suspense>
    );
  }

  return <PortalShell route={route} />;
}

function PortalShell({ route }: { route: Exclude<ReturnType<typeof useRoute>, 'login'> }) {
  const snapshot = useStats();
  // Held here (not in Registry) so the profile survives a route change.
  const [openReg, setOpenReg] = useState<string | null>(null);

  return (
      <div className="app-backdrop flex h-dvh flex-col overflow-hidden">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:px-3 focus:py-2 focus:font-bold focus:no-underline"
          style={{ background: 'var(--t-card)', color: 'var(--t-ink)' }}
        >
          Skip to main content
        </a>

        <Header snapshot={snapshot} />

        <main id="main-content" className="container-page flex min-h-0 w-full flex-1 flex-col pb-3 pt-3 sm:pt-4">
          {route === 'registry' ? (
            <Registry onOpen={setOpenReg} />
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
          className="w-full shrink-0 border-t"
          style={{ background: 'var(--t-card)', borderColor: 'var(--t-border)' }}
        >
          <div className="container-page py-2 sm:py-2.5">
            <div className="hidden items-start justify-between gap-6 sm:flex">
              <div className="flex min-w-0 gap-2.5">
                <span
                  className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: 'var(--t-danger)' }}
                  aria-hidden="true"
                />
                <p className="text-[0.68rem] leading-snug text-[var(--t-muted)]" style={{ textWrap: 'pretty' }}>
                  <span className="font-semibold text-[var(--t-ink)]">Disclaimer — </span>
                  This is an unofficial, third-party tool not affiliated with TGPC or any government body. Data is for
                  reference only — verify all information from official sources before use. Users assume all risk. No
                  warranty as to accuracy, completeness, or timeliness. No liability for errors, omissions, or actions
                  taken based on this content. Operated under fair dealing (Indian Copyright Act, 1957, Section 52).
                </p>
              </div>
              <div className="shrink-0 text-right text-[0.68rem] leading-snug text-[var(--t-muted)]">
                <div className="font-semibold text-[var(--t-ink)]">TGPC RPh Index © {new Date().getFullYear()}</div>
                <div>Unofficial public index · Open source</div>
              </div>
            </div>

            <details className="text-[0.72rem] text-[var(--t-muted)] sm:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1">
                <span>
                  <span className="font-semibold text-[var(--t-ink)]">Disclaimer</span> · TGPC RPh Index ©{' '}
                  {new Date().getFullYear()}
                </span>
                <span className="type-label">Info</span>
              </summary>
              <div className="space-y-1.5 pb-1 pt-1">
                <p className="leading-snug">
                  This is an unofficial, third-party tool not affiliated with TGPC or any government body. Data is for
                  reference only — verify all information from official sources before use. Users assume all risk. No
                  warranty as to accuracy, completeness, or timeliness. No liability for errors, omissions, or actions
                  taken based on this content. Operated under fair dealing (Indian Copyright Act, 1957, Section 52).
                </p>
                <p>Unofficial public index · Open source</p>
              </div>
            </details>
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
