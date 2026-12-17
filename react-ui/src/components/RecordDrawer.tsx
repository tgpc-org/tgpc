/**
 * Profile drawer: side sheet on desktop, bottom sheet on phones. Shows the
 * pharmacist profile, education, work experience, contact details and print
 * action. Radix Dialog handles focus trapping / Escape / scroll-lock.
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

function SectionHeading({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--t-ink)]">
      <span
        className="grid h-7 w-7 place-items-center rounded-lg"
        style={{ background: 'var(--t-primary-soft)', color: 'var(--t-primary)' }}
        aria-hidden="true"
      >
        {icon}
      </span>
      {children}
    </h3>
  );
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
          className="fixed inset-0 z-40 cursor-pointer border-0 p-0 backdrop-blur-[2px]"
          style={{ background: 'rgba(11,18,32,0.55)' }}
        />
        <Dialog.Content
          ref={panelRef}
          aria-describedby={undefined}
          aria-label={record ? `${record.name} profile` : 'Pharmacist profile'}
          className="fixed bottom-0 left-0 right-0 top-auto z-50 flex max-h-[92dvh] flex-col overflow-y-auto rounded-t-[24px] border-t pb-[env(safe-area-inset-bottom,0px)] shadow-2xl focus:outline-none sm:bottom-0 sm:left-auto sm:right-0 sm:top-0 sm:h-dvh sm:max-h-none sm:w-[480px] sm:rounded-none sm:border-l sm:border-t-0"
          style={{ background: 'var(--t-bg)', borderColor: 'var(--t-border)' }}
        >
          <div
            className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full sm:hidden"
            style={{ background: 'var(--t-border-soft)' }}
            aria-hidden="true"
          />
          <div
            data-print-omit
            className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b px-4 py-3 backdrop-blur-xl sm:px-5"
            style={{
              background: 'color-mix(in srgb, var(--t-bg) 88%, transparent)',
              borderColor: 'var(--t-border)',
            }}
          >
            <Dialog.Title asChild>
              <span className="font-display text-sm font-semibold text-[var(--t-ink)]">
                {loading ? 'Loading profile…' : err ? err.heading : 'Pharmacist profile'}
              </span>
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="grid h-9 w-9 place-items-center rounded-lg border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
              >
                <XIcon size={18} />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 space-y-5 p-4 sm:p-5">
            {loading ? (
              <div className="card space-y-3.5 p-4" aria-busy="true">
                {SKELETON_WIDTHS.map((w, i) => (
                  <div key={i} className="skeleton h-4" style={{ width: `${w}%` }} />
                ))}
              </div>
            ) : err ? (
              <div className="card flex flex-col items-center gap-2 px-4 py-12 text-center">
                <span
                  className="grid h-11 w-11 place-items-center rounded-full"
                  style={{ background: 'var(--t-danger-soft)' }}
                  aria-hidden="true"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: 'var(--t-danger)' }} />
                </span>
                <p className="font-display text-sm font-semibold text-[var(--t-ink)]">{err.message}</p>
              </div>
            ) : record ? (
              <>
                <div className="card overflow-hidden">
                  <div
                    className="relative h-20"
                    style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 65%, #05603a 100%)' }}
                    aria-hidden="true"
                  >
                    <div className="bg-grid absolute inset-0 opacity-30" />
                  </div>
                  <div className="px-4 pb-4">
                    <div className="-mt-11 flex items-end justify-between gap-3">
                      <div
                        className="relative shrink-0 overflow-hidden rounded-2xl border-4 shadow-lg"
                        style={{ width: 88, height: 108, borderColor: 'var(--t-card)', background: 'var(--t-surface)' }}
                      >
                        {!photoLoaded && !photoFailed && photoUrl ? (
                          <div
                            className="absolute inset-0 flex animate-pulse items-center justify-center"
                            style={{ background: 'var(--t-surface)' }}
                            aria-hidden="true"
                          >
                            <span className="text-base font-bold" style={{ color: 'var(--t-faint)' }}>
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
                            className="flex h-full w-full items-center justify-center"
                            style={{ background: 'var(--t-surface)' }}
                            aria-hidden="true"
                          >
                            <span className="text-lg font-bold" style={{ color: 'var(--t-faint)' }}>
                              {initials(record.name)}
                            </span>
                          </div>
                        )}
                      </div>
                      <span
                        className="mb-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold"
                        style={{
                          background: record.status === 'Active' ? 'var(--t-primary-soft)' : 'var(--t-danger-soft)',
                          borderColor: record.status === 'Active' ? 'var(--t-primary-border)' : 'var(--t-danger-border)',
                          color: 'var(--t-ink)',
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: record.status === 'Active' ? 'var(--t-primary)' : 'var(--t-danger)' }}
                          aria-hidden="true"
                        />
                        {record.status || 'Unknown'}
                      </span>
                    </div>

                    <div className="mt-3">
                      <p className="type-label">Registered pharmacist</p>
                      <h2 className="mt-1 font-display text-xl font-bold leading-tight tracking-tight text-[var(--t-ink)]">
                        {record.name}
                      </h2>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <span
                          className="rounded-lg border px-2 py-1 font-mono text-[0.7rem] font-semibold tabular-nums text-[var(--t-ink)]"
                          style={{ background: 'var(--t-info-soft)', borderColor: 'var(--t-info-border)' }}
                        >
                          RPC: {record.registration_number}
                        </span>
                        <span
                          className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[0.7rem] font-semibold text-[var(--t-ink)]"
                          style={{ background: 'var(--t-surface-2)', borderColor: 'var(--t-border)' }}
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ background: categoryColor(record.category) }}
                            aria-hidden="true"
                          />
                          {record.category}
                        </span>
                      </div>
                    </div>

                    <dl
                      className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border text-sm"
                      style={{ borderColor: 'var(--t-border)', background: 'var(--t-border)' }}
                    >
                      <div className="px-3 py-2.5" style={{ background: 'var(--t-card)' }}>
                        <dt className="type-label">Serial</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums text-[var(--t-ink)]">
                          #{record.serial_number ?? '—'}
                        </dd>
                      </div>
                      <div className="px-3 py-2.5" style={{ background: 'var(--t-card)' }}>
                        <dt className="type-label">Valid till</dt>
                        <dd className="mt-0.5 font-mono text-[0.8rem] font-semibold tabular-nums text-[var(--t-ink)]">
                          {record.validity_date || '—'}
                        </dd>
                      </div>
                    </dl>

                    <dl className="mt-3.5 flex flex-wrap gap-x-6 gap-y-2 text-[0.82rem]">
                      <div className="flex items-center gap-1.5">
                        <dt className="text-[var(--t-muted)]">Father:</dt>
                        <dd className="font-medium text-[var(--t-ink)]">{record.father_name || '—'}</dd>
                      </div>
                      {record.gender ? (
                        <div className="flex items-center gap-1.5">
                          <dt className="text-[var(--t-muted)]">Gender:</dt>
                          <dd className="font-medium text-[var(--t-ink)]">{record.gender}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>
                </div>

                {record.education && record.education.length > 0 ? (
                  <div className="space-y-3">
                    <SectionHeading icon={<GraduationCapIcon size={15} />}>Education</SectionHeading>
                    <div className="space-y-2.5">
                      {record.education.map((edu, ei) => (
                        <div
                          key={ei}
                          className="rounded-xl border p-3.5"
                          style={{ background: 'var(--t-surface-2)', borderColor: 'var(--t-border)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="type-label">Category</span>
                            <span
                              className="rounded-md border px-2 py-0.5 text-[0.7rem] font-semibold text-[var(--t-ink)]"
                              style={{ background: 'var(--t-card)', borderColor: 'var(--t-border)' }}
                            >
                              {edu.Category || '—'}
                            </span>
                          </div>
                          <dl className="mt-2.5 grid grid-cols-1 gap-1.5 text-[0.8rem] leading-relaxed">
                            <div>
                              <dt className="inline text-[var(--t-muted)]">Board / University: </dt>
                              <dd className="inline font-medium text-[var(--t-ink-soft)]">
                                {edu['Board/University'] || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="inline text-[var(--t-muted)]">College: </dt>
                              <dd className="inline font-medium text-[var(--t-ink-soft)]">
                                {edu['College Name'] || '—'}
                              </dd>
                            </div>
                            {edu['College Address'] ? (
                              <div>
                                <dt className="inline text-[var(--t-muted)]">Address: </dt>
                                <dd className="inline text-[var(--t-ink-soft)]">{edu['College Address']}</dd>
                              </div>
                            ) : null}
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                              <div>
                                <dt className="inline text-[var(--t-muted)]">HT No: </dt>
                                <dd className="inline font-mono font-medium tabular-nums text-[var(--t-ink-soft)]">
                                  {edu['HT No'] || '—'}
                                </dd>
                              </div>
                              {edu.From || edu.To ? (
                                <div>
                                  <dt className="inline text-[var(--t-muted)]">From–To: </dt>
                                  <dd className="inline text-[var(--t-ink-soft)]">
                                    {edu.From || ''}
                                    {edu.From && edu.To ? '–' : ''}
                                    {edu.To || ''}
                                  </dd>
                                </div>
                              ) : null}
                            </div>
                          </dl>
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
                  <div className="space-y-3">
                    <SectionHeading icon={<BriefcaseIcon size={15} />}>Work experience</SectionHeading>
                    <div
                      className="rounded-xl border p-3.5"
                      style={{ background: 'var(--t-surface-2)', borderColor: 'var(--t-border)' }}
                    >
                      <dl className="grid grid-cols-1 gap-2.5 text-[0.8rem]">
                        <div>
                          <dt className="type-label">Address</dt>
                          <dd className="mt-0.5 text-[var(--t-ink-soft)]">
                            {displayWork(record.work_experience.Address)}
                          </dd>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <dt className="type-label">State</dt>
                            <dd className="mt-0.5 text-[var(--t-ink-soft)]">
                              {displayWork(record.work_experience.State)}
                            </dd>
                          </div>
                          <div>
                            <dt className="type-label">District</dt>
                            <dd className="mt-0.5 text-[var(--t-ink-soft)]">
                              {displayWork(record.work_experience.District)}
                            </dd>
                          </div>
                        </div>
                        <div>
                          <dt className="type-label">Pin code</dt>
                          <dd className="mt-0.5 font-mono tabular-nums text-[var(--t-ink-soft)]">
                            {displayWork(record.work_experience['Pin code'])}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                ) : null}

                <ContactDetails reg={record.registration_number} />

                <div
                  data-print-omit
                  className="flex justify-end border-t pt-4"
                  style={{ borderColor: 'var(--t-border)' }}
                >
                  <button type="button" onClick={printPage} className="btn btn-outline">
                    <PrinterIcon size={15} aria-hidden="true" /> Print profile
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
