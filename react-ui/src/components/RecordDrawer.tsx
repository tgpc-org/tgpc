/**
 * Profile drawer — a port of the live `ProfileSidebar.svelte`: side sheet on
 * desktop, bottom sheet on phones, one bordered profile module (photo,
 * RPC/category/status pills, serial/valid-till, father/gender row, education
 * cards, work experience, compact contact details, Print). Radix Dialog
 * keeps focus trapping / Escape / scroll-lock behaviour.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { BriefcaseIcon, GraduationCapIcon, PrinterIcon, XIcon } from '@phosphor-icons/react';
import { CATEGORY_COLORS } from '../lib/colors';
import type { PharmacistRecord } from '../lib/types';
import { getRecord, type ApiFailure } from '../lib/api';
import ContactDetails from './ContactDetails';

const SKELETON_WIDTHS = [92, 70, 84, 60, 78, 66];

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
function displayWork(v: string | null | undefined): string {
  if (!v) return '—';
  const t = v.trim();
  if (t === '' || t === '----' || t === '--' || t === '—') return '—';
  return v;
}

function categoryColor(cat: string): string {
  const c = CATEGORY_COLORS[cat as keyof typeof CATEGORY_COLORS];
  if (!c) return 'var(--t-muted)';
  return c === '#111827' ? 'var(--t-ink)' : c;
}

type DrawerError = { kind: 'not-found' } | { kind: 'invalid' } | ApiFailure;

function errorCopy(error: DrawerError, reg: string): { heading: string; message: string } {
  switch (error.kind) {
    case 'invalid':
      return { heading: 'Not found', message: 'Enter a valid registration number, for example TG083814.' };
    case 'not-found':
      return { heading: 'Not found', message: `No record found for ${reg}` };
    case 'rate-limited':
      return {
        heading: 'Too many requests',
        message: error.retryAfterSeconds
          ? `Please wait ${error.retryAfterSeconds} seconds, then try again.`
          : 'Please wait a minute, then try again.',
      };
    default:
      return {
        heading: 'Unavailable',
        message: 'This profile could not be loaded — the registry service did not answer. Try again in a moment.',
      };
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
  const [record, setRecord] = useState<PharmacistRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<DrawerError | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);

  // Fetch the full profile (education, work experience, photo) when a row is
  // opened. Search rows are deliberately lean, so this is the only call that
  // returns the detail sections.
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

  /**
   * Printing from the drawer must print the profile card itself, not the
   * page behind it. A detached clone is appended to <body> for the duration
   * of the print; app.css hides everything else while it exists.
   */
  const removePrintPortal = useCallback(() => {
    document.querySelector('[data-print-portal]')?.remove();
    document.body.classList.remove('print-portal-open');
  }, []);

  const buildPrintPortal = useCallback(() => {
    const panel = panelRef.current;
    if (!panel || !record) return;
    removePrintPortal();
    const portal = document.createElement('div');
    portal.setAttribute('data-print-portal', '');
    portal.innerHTML = panel.innerHTML;
    portal.querySelectorAll('button').forEach((b) => b.remove());
    portal.querySelectorAll('[data-print-omit]').forEach((el) => el.remove());
    document.body.appendChild(portal);
    document.body.classList.add('print-portal-open');
  }, [record, removePrintPortal]);

  useEffect(() => {
    const onBefore = () => buildPrintPortal();
    const onAfter = () => removePrintPortal();
    window.addEventListener('beforeprint', onBefore);
    window.addEventListener('afterprint', onAfter);
    return () => {
      window.removeEventListener('beforeprint', onBefore);
      window.removeEventListener('afterprint', onAfter);
      removePrintPortal();
    };
  }, [buildPrintPortal, removePrintPortal]);

  const printPage = useCallback(() => {
    buildPrintPortal();
    window.print();
  }, [buildPrintPortal]);

  if (!reg) return null;

  const photoUrl = record
    ? `/api/photo/${record.registration_number}${record.photo_sig ? `?sig=${record.photo_sig}` : ''}`
    : '';
  const err = error ? errorCopy(error, reg) : null;

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-40 cursor-pointer border-0 p-0"
          style={{ background: 'rgba(17,24,39,0.3)' }}
        />
        <Dialog.Content
          ref={panelRef}
          aria-describedby={undefined}
          aria-label={record ? `${record.name} profile` : 'Pharmacist profile'}
          className="fixed bottom-0 left-0 right-0 top-auto z-50 flex max-h-[88dvh] flex-col overflow-y-auto rounded-t-2xl border-t pb-[env(safe-area-inset-bottom,0px)] focus:outline-none sm:bottom-0 sm:left-auto sm:right-0 sm:top-0 sm:h-dvh sm:max-h-none sm:w-[420px] sm:rounded-none sm:border-l sm:border-t-0"
          style={{ background: 'var(--t-bg)', borderColor: 'var(--t-border)' }}
        >
          <div
            className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full sm:hidden"
            style={{ background: 'var(--t-border-soft)' }}
            aria-hidden="true"
          />
          <div
            data-print-omit
            className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b px-4 py-3"
            style={{ background: 'var(--t-bg)', borderColor: 'var(--t-border)' }}
          >
            <Dialog.Title asChild>
              <span className="truncate text-sm font-semibold text-[var(--t-ink)]">
                {loading ? 'Loading…' : err ? err.heading : 'Profile'}
              </span>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full border text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface-3)]"
                style={{ borderColor: 'var(--t-border)' }}
              >
                <XIcon size={16} />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 space-y-3 p-3">
            {loading ? (
              <div className="space-y-3 py-4" aria-busy="true">
                {SKELETON_WIDTHS.map((w, i) => (
                  <div
                    key={i}
                    className="h-4 animate-pulse rounded bg-[var(--t-surface)]"
                    style={{ width: `${w}%` }}
                  />
                ))}
              </div>
            ) : err ? (
              <div className="space-y-2 px-3 py-8 text-center">
                <div
                  className="mx-auto h-1 w-10 rounded-full"
                  style={{ background: 'rgba(239,68,68,0.55)' }}
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold" style={{ color: 'var(--t-ink)' }}>
                  {err.message}
                </p>
              </div>
            ) : record ? (
              <div
                className="space-y-3 rounded-xl border p-3"
                style={{ background: 'var(--t-bg)', borderColor: 'var(--t-border)' }}
              >
                <div className="flex items-start gap-4">
                  <div
                    className="relative shrink-0 overflow-hidden rounded-lg bg-[var(--t-surface)]"
                    style={{ width: 80, height: 100 }}
                  >
                    {!photoLoaded && !photoFailed && photoUrl ? (
                      <div className="absolute inset-0 flex animate-pulse items-center justify-center" aria-hidden="true">
                        <span className="text-sm font-bold" style={{ color: 'var(--t-faint)' }}>
                          {initials(record.name)}
                        </span>
                      </div>
                    ) : null}
                    {photoUrl && !photoFailed ? (
                      <img
                        src={photoUrl}
                        alt={`${record.name}'s photo`}
                        decoding="async"
                        onError={() => setPhotoFailed(true)}
                        onLoad={() => setPhotoLoaded(true)}
                        className={`relative h-full w-full object-cover ${photoLoaded ? '' : 'opacity-0'}`}
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-center justify-center bg-[var(--t-surface)]"
                        aria-hidden="true"
                      >
                        <span className="text-lg font-bold" style={{ color: 'var(--t-faint)' }}>
                          {initials(record.name)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="truncate text-base font-bold text-[var(--t-ink)]">{record.name}</h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-full px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wider tabular-nums"
                        style={{
                          background: 'color-mix(in srgb, #2563eb 12%, transparent)',
                          color: 'var(--t-ink)',
                        }}
                      >
                        RPC: {record.registration_number}
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wider"
                        style={{
                          background: `color-mix(in srgb, ${categoryColor(record.category)} 14%, transparent)`,
                          color: 'var(--t-ink)',
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: categoryColor(record.category) }}
                          aria-hidden="true"
                        />
                        {record.category}
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wider"
                        style={{
                          background:
                            record.status === 'Active' ? 'rgba(0,204,102,0.14)' : 'rgba(239,68,68,0.12)',
                          color: 'var(--t-ink)',
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: record.status === 'Active' ? '#00cc66' : '#ef4444' }}
                          aria-hidden="true"
                        />
                        {record.status || 'Unknown'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-[var(--t-muted)]">
                      <span>
                        Serial:{' '}
                        <span className="font-medium text-[var(--t-ink-soft)]">
                          #{record.serial_number ?? '—'}
                        </span>
                      </span>
                      <span>
                        Valid till:{' '}
                        <span className="font-medium text-[var(--t-ink-soft)]">{record.validity_date || '—'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 border-t border-[var(--t-surface)] pt-2 text-sm">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[var(--t-muted)]">Father:</span>
                    <span className="text-sm font-medium text-[var(--t-ink-soft)]">{record.father_name || '—'}</span>
                  </div>
                  {record.gender ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[var(--t-muted)]">Gender:</span>
                      <span className="text-sm font-medium text-[var(--t-ink-soft)]">{record.gender}</span>
                    </div>
                  ) : null}
                </div>

                {record.education && record.education.length > 0 ? (
                  <div className="space-y-2 border-t border-[var(--t-surface)] pt-2">
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-[var(--t-ink)]">
                      <GraduationCapIcon size={16} className="text-[#00cc66]" aria-hidden="true" /> Education
                    </h3>
                    <div className="space-y-3">
                      {record.education.map((edu, ei) => (
                        <div
                          key={ei}
                          className="space-y-1.5 rounded-lg border border-[var(--t-surface)] bg-[var(--t-surface-3)] p-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]">
                              Category
                            </span>
                            <span className="text-xs font-semibold" style={{ color: 'var(--t-ink)' }}>
                              {edu.Category || '—'}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 gap-1.5 text-xs">
                            <div>
                              <span className="text-[var(--t-muted)]">Board / University:</span>{' '}
                              <span className="font-medium text-[var(--t-ink-soft)]">{edu['Board/University'] || '—'}</span>
                            </div>
                            <div>
                              <span className="text-[var(--t-muted)]">College:</span>{' '}
                              <span className="font-medium text-[var(--t-ink-soft)]">{edu['College Name'] || '—'}</span>
                            </div>
                            {edu['College Address'] ? (
                              <div>
                                <span className="text-[var(--t-muted)]">Address:</span>{' '}
                                <span className="text-[var(--t-ink-soft)]">{edu['College Address']}</span>
                              </div>
                            ) : null}
                            <div className="flex gap-4">
                              <span className="text-[var(--t-muted)]">HT No:</span>{' '}
                              <span className="font-medium tabular-nums text-[var(--t-ink-soft)]">{edu['HT No'] || '—'}</span>{' '}
                              {edu.From || edu.To ? (
                                <>
                                  <span className="text-[var(--t-muted)]">From–To:</span>{' '}
                                  <span className="text-[var(--t-ink-soft)]">
                                    {edu.From || ''}
                                    {edu.From && edu.To ? '–' : ''}
                                    {edu.To || ''}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {record.work_experience &&
                [
                  record.work_experience.Address,
                  record.work_experience.State,
                  record.work_experience.District,
                  record.work_experience['Pin code'],
                ].some((v) => displayWork(v) !== '—') ? (
                  <div className="space-y-2 border-t border-[var(--t-surface)] pt-2">
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-[var(--t-ink)]">
                      <BriefcaseIcon size={16} className="text-[#00cc66]" aria-hidden="true" /> Work Experience
                    </h3>
                    <dl className="grid grid-cols-1 gap-2 text-xs">
                      <div>
                        <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]">Address</dt>
                        <dd className="mt-0.5 text-[var(--t-ink-soft)]">{displayWork(record.work_experience.Address)}</dd>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]">State</dt>
                          <dd className="mt-0.5 text-[var(--t-ink-soft)]">{displayWork(record.work_experience.State)}</dd>
                        </div>
                        <div>
                          <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]">District</dt>
                          <dd className="mt-0.5 text-[var(--t-ink-soft)]">{displayWork(record.work_experience.District)}</dd>
                        </div>
                      </div>
                      <div>
                        <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]">Pin Code</dt>
                        <dd className="mt-0.5 text-[var(--t-ink-soft)]">{displayWork(record.work_experience['Pin code'])}</dd>
                      </div>
                    </dl>
                  </div>
                ) : null}

                <ContactDetails reg={record.registration_number} />

                <div className="flex justify-end border-t border-[var(--t-surface)] pt-3">
                  <button
                    type="button"
                    onClick={printPage}
                    className="flex items-center gap-1.5 rounded border border-[var(--t-border)] px-2.5 py-1 text-xs font-medium text-[var(--t-ink-soft)] transition-colors hover:bg-[var(--t-row)]"
                  >
                    <PrinterIcon size={14} aria-hidden="true" /> Print
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
