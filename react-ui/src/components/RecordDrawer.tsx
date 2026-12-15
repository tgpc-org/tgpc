import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, SkeletonLine } from '@cloudflare/kumo';
import { GraduationCapIcon, PrinterIcon, XIcon } from '@phosphor-icons/react';
import { CATEGORY_LABELS, type PharmacistRecord } from '../lib/types';
import { getRecord, type ApiFailure } from '../lib/api';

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

function initials(name: string | null | undefined): string {
  if (!name) return '—';
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || '—'
  );
}

/** Blank and dashed placeholders in the source data are not values. */
function display(v: string | null | undefined): string {
  const t = (v ?? '').trim();
  if (t === '' || t === '----' || t === '--' || t === '—') return '—';
  return t;
}

type DrawerError = { kind: 'not-found' } | { kind: 'invalid' } | ApiFailure;

function errorCopy(error: DrawerError): string {
  switch (error.kind) {
    case 'not-found':
      return 'No pharmacist is registered under this number.';
    case 'invalid':
      return 'That registration number is not in a recognised format.';
    case 'rate-limited':
      return 'The registry is rate-limiting lookups. Try again in a moment.';
    default:
      return 'The profile could not be loaded. Check the connection and try again.';
  }
}

export default function RecordDrawer({
  reg,
  onClose,
}: {
  /** Registration number to load; null keeps the drawer closed. */
  reg: string | null;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [record, setRecord] = useState<PharmacistRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<DrawerError | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);

  // Fetch the full profile (education, work experience, photo signature) when
  // a row is opened. Search rows are deliberately lean, so this is the only
  // call that returns the detail sections.
  useEffect(() => {
    if (!reg) {
      setRecord(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setRecord(null);
    setPhotoFailed(false);
    setPhotoLoaded(false);
    getRecord(reg).then((outcome) => {
      if (cancelled) return;
      setLoading(false);
      if (outcome.kind === 'ok') setRecord(outcome.record);
      else setError(outcome);
    });
    return () => {
      cancelled = true;
    };
  }, [reg]);

  // Focus management: trap Tab inside the panel, Escape closes, and focus
  // returns to whatever opened the drawer.
  useEffect(() => {
    if (!reg) return;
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
        (el) => el.offsetParent !== null,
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
      if (opener?.isConnected) opener.focus();
    };
  }, [reg, onClose]);

  /**
   * Printing from the drawer must print the profile, not the page behind it.
   * A detached clone is appended to <body> for the duration of the print;
   * app.css hides everything else while it exists.
   */
  const printProfile = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    document.querySelector('[data-print-portal]')?.remove();
    const portal = document.createElement('div');
    portal.setAttribute('data-print-portal', '');
    portal.innerHTML = panel.innerHTML;
    portal.querySelectorAll('button, [data-print-omit]').forEach((el) => el.remove());
    document.body.appendChild(portal);
    document.body.classList.add('print-portal-open');
    window.print();
    portal.remove();
    document.body.classList.remove('print-portal-open');
  }, []);

  if (!reg) return null;

  const photoUrl =
    record?.photo_sig && record.registration_number
      ? `/api/photo/${encodeURIComponent(record.registration_number)}?sig=${encodeURIComponent(record.photo_sig)}`
      : '';

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <button
        type="button"
        aria-label="Close profile"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-kumo-contrast/30"
      />
      <div
        ref={panelRef}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-kumo-hairline bg-kumo-base shadow-2xl"
      >
        <header className="flex items-center gap-3 border-b border-kumo-hairline p-4" data-print-omit>
          <div className="min-w-0">
            <h2 id="drawer-title" className="truncate text-[15px] font-semibold text-kumo-strong">
              {loading ? 'Loading…' : record?.name ?? (error ? 'Profile unavailable' : 'Profile')}
            </h2>
            <p className="mt-0.5 font-mono text-[12px] tabular-nums text-kumo-subtle">{reg}</p>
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
          {loading ? (
            <div className="space-y-3 py-2">
              <SkeletonLine className="h-[100px] w-[80px]" />
              {[92, 70, 84, 60, 78].map((w) => (
                <SkeletonLine
                  key={w}
                  className={w >= 80 ? 'h-[14px] w-[80%]' : w >= 70 ? 'h-[14px] w-[70%]' : 'h-[14px] w-[60%]'}
                />
              ))}
            </div>
          ) : error ? (
            <div className="px-2 py-10 text-center">
              <div
                className="mx-auto mb-3 h-1 w-10 rounded-full bg-tgpc-red/50"
                aria-hidden="true"
              />
              <p className="text-[13px] font-semibold text-kumo-strong">{errorCopy(error)}</p>
            </div>
          ) : record ? (
            <>
              <div className="flex items-start gap-3">
                <div className="relative h-[100px] w-[80px] shrink-0 overflow-hidden rounded-[6px] bg-kumo-tint">
                  {photoUrl && !photoFailed ? (
                    <img
                      src={photoUrl}
                      alt={`${record.name} photograph`}
                      decoding="async"
                      onError={() => setPhotoFailed(true)}
                      onLoad={() => setPhotoLoaded(true)}
                      className={`h-full w-full object-cover ${photoLoaded ? '' : 'opacity-0'}`}
                    />
                  ) : null}
                  {(!photoUrl || photoFailed || !photoLoaded) && (
                    <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
                      <span className="text-[15px] font-bold text-kumo-subtle">
                        {initials(record.name)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={record.status === 'Active' ? 'success' : 'error'} appearance="dot">
                      {record.status ?? 'Unknown'}
                    </Badge>
                    <Badge variant="outline">{CATEGORY_LABELS[record.category]}</Badge>
                  </div>
                  <p className="mt-2 text-[12px] text-kumo-subtle">
                    Serial{' '}
                    <span className="font-mono tabular-nums text-kumo-default">
                      {typeof record.serial_number === 'number'
                        ? `#${record.serial_number.toLocaleString('en-IN')}`
                        : '—'}
                    </span>
                  </p>
                  <p className="mt-1 text-[12px] text-kumo-subtle">
                    Valid till{' '}
                    <span className="font-mono tabular-nums text-kumo-default">
                      {record.validity_date ?? '—'}
                    </span>
                  </p>
                </div>
              </div>

              <dl className="mt-4">
                <Field label="Father name" value={display(record.father_name)} />
                <Field label="Gender" value={display(record.gender)} />
                <Field label="Category" value={CATEGORY_LABELS[record.category]} />
                <Field label="Valid till" value={display(record.validity_date)} />
              </dl>

              {record.education && record.education.length > 0 && (
                <section className="mt-4">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-kumo-subtle">
                    <GraduationCapIcon size={13} aria-hidden="true" /> Education
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {record.education.map((edu, i) => (
                      <li
                        key={`${edu['HT No'] ?? edu['Board/University'] ?? i}`}
                        className="rounded-[6px] border border-kumo-hairline bg-kumo-tint p-2.5"
                      >
                        <p className="text-[12px] font-semibold text-kumo-strong">
                          {display(edu.Category)}
                        </p>
                        <p className="mt-1 text-[12px] text-kumo-subtle">
                          {display(edu['Board/University'])}
                        </p>
                        <p className="text-[12px] text-kumo-subtle">{display(edu['College Name'])}</p>
                        {edu.From || edu.To ? (
                          <p className="mt-1 font-mono text-[11px] tabular-nums text-kumo-subtle">
                            {[edu.From, edu.To].filter(Boolean).join(' – ')}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {record.work_experience &&
                [record.work_experience.Address, record.work_experience.District].some(
                  (v) => display(v) !== '—',
                ) && (
                  <section className="mt-4">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-kumo-subtle">
                      Work address
                    </h3>
                    <p className="mt-1.5 text-[12px] leading-5 text-kumo-default">
                      {[
                        record.work_experience.Address,
                        record.work_experience.District,
                        record.work_experience.State,
                        record.work_experience['Pin code'],
                      ]
                        .map(display)
                        .filter((v) => v !== '—')
                        .join(', ')}
                    </p>
                  </section>
                )}

              <p className="mt-4 rounded-[6px] border border-kumo-hairline bg-kumo-tint p-3 text-[12px] leading-5 text-kumo-subtle">
                Contact details (phone, email) are restricted to council staff and are served only
                to an authenticated admin session.
              </p>
            </>
          ) : null}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-kumo-hairline p-3" data-print-omit>
          <button
            type="button"
            onClick={printProfile}
            disabled={!record}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-kumo-line px-2.5 py-1.5 text-[12px] font-medium text-kumo-strong hover:bg-kumo-tint disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
          >
            <PrinterIcon size={13} aria-hidden="true" /> Print profile
          </button>
        </footer>
      </div>
    </div>
  );
}
