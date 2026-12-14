import { useEffect, useRef } from 'react';
import { Badge } from '@cloudflare/kumo';
import { XIcon } from '@phosphor-icons/react';
import { CATEGORY_LABELS, type PharmacistRecord } from '../data/records';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[132px_1fr] gap-3 border-b border-kumo-hairline py-2.5 last:border-b-0">
      <dt className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">{label}</dt>
      <dd className="font-mono text-[12px] tabular-nums text-kumo-default">{value}</dd>
    </div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function RecordDrawer({
  record,
  onClose,
}: {
  record: PharmacistRecord | null;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!record) return;
    // Remember what opened the drawer so focus can go back there on close.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && panel.contains(active);
      if (e.shiftKey && (!inside || active === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      // Only restore if the element is still in the document; the row may be gone.
      if (opener?.isConnected) opener.focus();
    };
  }, [record, onClose]);

  if (!record) return null;

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-kumo-contrast/30"
      />
      <aside
        ref={panelRef}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-kumo-hairline bg-kumo-base shadow-2xl"
      >
        <header className="flex items-start gap-3 border-b border-kumo-hairline p-4">
          <div className="min-w-0">
            <h2 id="drawer-title" className="truncate text-[15px] font-semibold text-kumo-strong">
              {record.name}
            </h2>
            <p className="mt-0.5 font-mono text-[12px] tabular-nums text-kumo-subtle">
              {record.registration_number}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-auto grid size-7 shrink-0 place-items-center rounded-[4px] text-kumo-subtle hover:bg-kumo-fill hover:text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
          >
            <XIcon size={15} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          <div className="mb-3 flex items-center gap-2">
            <Badge variant={record.status === 'Active' ? 'success' : 'error'} appearance="dot">
              {record.status}
            </Badge>
            <Badge variant="outline">{CATEGORY_LABELS[record.category]}</Badge>
          </div>

          <dl>
            <Field label="Father name" value={record.father_name ?? '—'} />
            <Field label="Gender" value={record.gender} />
            <Field label="Category" value={CATEGORY_LABELS[record.category]} />
            <Field label="Serial number" value={record.serial_number.toLocaleString('en-IN')} />
            <Field label="Valid till" value={record.validity_date ?? '—'} />
            <Field label="Status" value={record.status} />
          </dl>

          <p className="mt-4 rounded-[6px] border border-kumo-hairline bg-kumo-tint p-3 text-[12px] leading-5 text-kumo-subtle">
            Contact details (address, phone, email) are restricted to council staff and are served
            only to an authenticated admin session.
          </p>
        </div>

        <footer className="border-t border-kumo-hairline p-3">
          <p className="text-[11px] text-kumo-subtle">
            Prototype drawer · mock record · Escape to close
          </p>
        </footer>
      </aside>
    </div>
  );
}
