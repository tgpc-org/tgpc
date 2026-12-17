/**
 * Advanced result filters, tucked behind a Filters button on every viewport.
 * The panel opens as a popover so refining never pushes the result list
 * around; active filters are summarised as removable chips by Registry.
 */
import { useEffect, useRef, useState } from 'react';
import DatePicker from './DatePicker';

export interface AdvancedFilters {
  registration_number: string;
  name: string;
  father_name: string;
  gender: '' | 'Male' | 'Female';
  status: '' | 'Active' | 'Inactive';
  /** ISO yyyy-mm-dd ('' when unset) — the DatePicker's value. */
  valid_till: string;
}

export const EMPTY_FILTERS: AdvancedFilters = {
  registration_number: '',
  name: '',
  father_name: '',
  gender: '',
  status: '',
  valid_till: '',
};

export function activeFilterCount(f: AdvancedFilters): number {
  return Object.values(f).filter((v) => v !== '').length;
}

interface Props {
  value: AdvancedFilters;
  onChange: (next: AdvancedFilters) => void;
  onClear: () => void;
}

const LABEL_CLASS = 'type-label';
const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-[0.85rem] text-[var(--t-ink)] outline-none transition-all placeholder:text-[var(--t-faint)] focus:border-[#00cc66] focus:ring-2 focus:ring-[rgba(0,204,102,0.15)] sm:h-9';

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className={LABEL_CLASS}>{label}</span>
      {children}
    </label>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
  /** Active-pill background when this option is selected. */
  activeBg?: string;
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Option<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex h-11 rounded-full bg-[var(--t-surface)] p-1 sm:h-9">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className="flex-1 cursor-pointer rounded-full border-none px-2.5 text-[0.8rem] font-semibold transition-all sm:text-[0.75rem]"
            style={
              on
                ? { background: o.activeBg ?? '#00cc66', color: 'var(--t-ink)' }
                : { background: 'transparent', color: 'var(--t-ink-soft)' }
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export default function Refiners({ value, onChange, onClear }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const active = activeFilterCount(value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const set = <K extends keyof AdvancedFilters>(key: K, v: AdvancedFilters[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="refiner-fields"
        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors sm:h-9"
        style={{
          borderColor: active > 0 ? '#00cc66' : 'var(--t-border)',
          background: 'var(--t-bg)',
          color: 'var(--t-ink)',
        }}
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 6h18M7 12h10M10 18h4" />
        </svg>
        Filters
        {active > 0 ? (
          <span
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[0.7rem] font-bold tabular-nums"
            style={{ background: 'rgba(0,204,102,0.14)', color: 'var(--t-ink)' }}
          >
            {active}
          </span>
        ) : null}
        <svg
          className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          id="refiner-fields"
          role="group"
          aria-label="Advanced filters"
          className="absolute left-0 top-full z-40 mt-2 w-[min(92vw,720px)] rounded-xl border border-[var(--t-border)] p-3 shadow-lg"
          style={{ background: 'var(--t-bg)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <p className="text-xs text-[var(--t-muted)]">
              Narrow the current result set. The main search box still applies on top.
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded border border-[var(--t-border)] px-2 py-1 text-[0.7rem] font-semibold text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)]"
            >
              Done
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="RPC starts with">
              <input
                type="text"
                value={value.registration_number}
                onChange={(e) => set('registration_number', e.target.value.toUpperCase())}
                placeholder="TG..."
                aria-label="RPC starts with"
                autoComplete="off"
                spellCheck={false}
                className={INPUT_CLASS}
              />
            </Field>

            <Field label="Name contains">
              <input
                type="text"
                value={value.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Name"
                aria-label="Name contains"
                autoComplete="off"
                className={INPUT_CLASS}
              />
            </Field>

            <Field label="Father name contains">
              <input
                type="text"
                value={value.father_name}
                onChange={(e) => set('father_name', e.target.value)}
                placeholder="Father name"
                aria-label="Father name contains"
                autoComplete="off"
                className={INPUT_CLASS}
              />
            </Field>

            <Field label="Gender">
              <Segmented
                label="Gender"
                value={value.gender}
                onChange={(v) => set('gender', v)}
                options={[
                  { value: '', label: 'All' },
                  { value: 'Male', label: 'Male' },
                  { value: 'Female', label: 'Female' },
                ]}
              />
            </Field>

            <Field label="Status">
              <Segmented
                label="Status"
                value={value.status}
                onChange={(v) => set('status', v)}
                options={[
                  { value: '', label: 'All' },
                  { value: 'Active', label: 'Active' },
                  { value: 'Inactive', label: 'Inactive', activeBg: '#ef4444' },
                ]}
              />
            </Field>

            <Field label="Valid till">
              <DatePicker value={value.valid_till} onChange={(iso) => set('valid_till', iso)} placeholder="DD/MM/YYYY" />
            </Field>
          </div>

          {active > 0 ? (
            <div className="mt-3 flex items-center justify-end border-t border-[var(--t-border-soft)] pt-2.5">
              <button
                type="button"
                onClick={onClear}
                className="h-9 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors hover:bg-[rgba(239,68,68,0.12)]"
                style={{ borderColor: 'rgba(239,68,68,0.35)', background: 'var(--t-bg)', color: 'var(--t-ink)' }}
              >
                Clear all filters
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
