import { useEffect, useState } from 'react';
import Header from './components/Header';
import Registry from './pages/Registry';
import Notices from './pages/Notices';
import Dispatch from './pages/Dispatch';
import Admin from './pages/Admin';
import RecordDrawer from './components/RecordDrawer';
import { useRoute } from './lib/router';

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
        ) : route === 'notices' ? (
          <Notices />
        ) : route === 'dispatch' ? (
          <Dispatch />
        ) : (
          <Admin />
        )}
      </main>

      <footer className="border-t border-kumo-hairline px-4 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-kumo-subtle">
          <span>Telangana State Pharmacy Council</span>
          <span aria-hidden="true">·</span>
          <span>Reads the live public registry API</span>
        </div>
      </footer>

      <RecordDrawer reg={openReg} onClose={() => setOpenReg(null)} />
    </div>
  );
}
