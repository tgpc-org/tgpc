import { Suspense, lazy, useEffect, useState } from 'react';
import { SkeletonLine } from '@cloudflare/kumo';
import Header from './components/Header';
import Registry from './pages/Registry';
import { useRoute } from './lib/router';

// Route-level code splitting: the registry is the landing page and stays in
// the initial bundle; notices, dispatch and the (heaviest) admin load on
// first navigation so first paint pays only for what it renders.
const Notices = lazy(() => import('./pages/Notices'));
const Dispatch = lazy(() => import('./pages/Dispatch'));
const Admin = lazy(() => import('./pages/Admin'));
// The drawer (Radix Dialog + profile fetch) loads on first row activation.
const RecordDrawer = lazy(() => import('./components/RecordDrawer'));

function RouteFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-3 px-4 py-8" aria-busy="true">
      <SkeletonLine className="h-7 w-44" />
      <SkeletonLine className="h-4 w-72" />
      <SkeletonLine className="h-40 w-full" />
    </div>
  );
}

export default function App() {
  const route = useRoute();
  // Held here (not in Registry) so the profile survives a route change.
  const [openReg, setOpenReg] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  return (
    <div className="min-h-dvh bg-kumo-canvas">
      <Header route={route} />

      <main>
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

      <footer className="border-t border-kumo-hairline px-4 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-kumo-subtle">
          <span>Telangana State Pharmacy Council</span>
          <span aria-hidden="true">·</span>
          <span>Reads the live public registry API</span>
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
