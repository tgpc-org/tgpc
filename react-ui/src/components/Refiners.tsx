/**
 * Advanced result filters, tucked behind a Filters button. The panel opens as
 * a popover card so refining never pushes the result list around; active
 * filters are summarised as removable chips by Registry.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckIcon, SlidersHorizontalIcon, XIcon } from '@phosphor-icons/react';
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

function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="type-label">{label}</span>
      {children}
    </label>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
  /** Tint when this option is selected. */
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
    <div role="group" aria-label={label} className="segmented">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className="segmented-btn"
            style={on ? { background: o.activeBg ?? 'var(--t-card)', color: 'var(--t-ink)' } : undefined}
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
        className="btn btn-outline"
        style={active > 0 ? { borderColor: 'var(--t-primary)', background: 'var(--t-primary-soft)' } : undefined}
      >
        <SlidersHorizontalIcon size={15} aria-hidden="true" />
        Filters
        {active > 0 ? (
          <span
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[0.7rem] font-bold tabular-nums"
            style={{ background: 'var(--t-primary)', color: 'var(--t-primary-fg)' }}
          >
            {active}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          id="refiner-fields"
          role="group"
          aria-label="Advanced filters"
          className="animate-fade-up absolute left-0 top-full z-40 mt-2 w-[min(92vw,720px)] rounded-2xl border p-4"
          style={{
            background: 'var(--t-card)',
            borderColor: 'var(--t-border)',
            boxShadow: 'var(--t-shadow-pop)',
          }}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-sm font-semibold text-[var(--t-ink)]">Advanced filters</p>
              <p className="mt-0.5 text-xs text-[var(--t-muted)]">
                Narrow the current result set. The main search box still applies on top.
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-primary min-h-9 shrink-0">
              Done
            </button>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="RPC starts with">
              <input
                type="text"
                value={value.registration_number}
                onChange={(e) => set('registration_number', e.target.value.toUpperCase())}
                placeholder="TG…"
                aria-label="RPC starts with"
                autoComplete="off"
                spellCheck={false}
                className="input font-mono"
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
                className="input"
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
                className="input"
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
                  { value: 'Active', label: 'Active', activeBg: 'var(--t-primary-soft)' },
                  { value: 'Inactive', label: 'Inactive', activeBg: 'var(--t-danger-soft)' },
                ]}
              />
            </Field>

            <Field label="Valid till">
              <DatePicker value={value.valid_till} onChange={(iso) => set('valid_till', iso)} placeholder="DD/MM/YYYY" />
            </Field>
          </div>

          {active > 0 ? (
            <div className="mt-4 flex items-center justify-between border-t pt-3" style={{ borderColor: 'var(--t-border)' }}>
              <span className="text-xs text-[var(--t-muted)]">
                {active} filter{active === 1 ? '' : 's'} active
              </span>
              <button type="button" onClick={onClear} className="btn btn-danger-soft min-h-9">
                <XIcon size={14} aria-hidden="true" />
                Clear all filters
              </button>
            </div>
          ) : (
            <div
              className="mt-4 flex items-center gap-1.5 border-t pt-3 text-xs text-[var(--t-muted)]"
              style={{ borderColor: 'var(--t-border)' }}
            >
              <CheckIcon size={14} aria-hidden="true" />
              No advanced filters active
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
