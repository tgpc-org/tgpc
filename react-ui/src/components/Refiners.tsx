/**
 * Result filters — unified here with the desktop results table, hidden
 * behind a toggle on mobile until a search has produced rows. A faithful
 * port of the earlier live refiner panel: RPC / name / father name inputs,
 * pill segmented controls for gender and status (Inactive carries brand
 * red), and the calendar DatePicker for valid-till. The panel border turns
 * brand green while any filter is active.
 */
import { useState, type ReactNode } from 'react';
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

const LABEL_CLASS = 'text-[0.65rem] font-semibold uppercase tracking-widest text-[var(--t-muted)]';
const INPUT_CLASS =
  'h-8 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-bg)] px-2.5 text-[0.8rem] outline-none transition-all focus:border-[#00cc66] focus:ring-2 focus:ring-[rgba(0,204,102,0.15)]';

function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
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
    <div role="group" aria-label={label} className="flex h-8 rounded-full bg-[var(--t-surface)] p-1">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className="flex-1 cursor-pointer rounded-full border-none px-2.5 text-[0.75rem] font-semibold transition-all"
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
  const active = activeFilterCount(value) > 0;

  const set = <K extends keyof AdvancedFilters>(key: K, v: AdvancedFilters[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div
      className="mb-2 rounded-lg border bg-[var(--t-bg)] p-2.5 transition-colors"
      style={{ borderColor: active ? '#00cc66' : 'var(--t-border)' }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="refiner-fields"
        className="flex w-full cursor-pointer items-center justify-between gap-2 border-none bg-transparent p-0 py-2 text-[0.7rem] font-semibold uppercase tracking-widest text-[var(--t-muted)] lg:hidden"
      >
        <span className="flex items-center gap-1.5">
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 6h18M7 12h10M10 18h4" />
          </svg>
          Refine
          {active && (
            <span
              className="rounded px-1.5 py-0.5 text-[0.65rem] normal-case tracking-normal"
              style={{ background: 'rgba(0,204,102,0.14)', color: 'var(--t-ink)' }}
            >
              Active
            </span>
          )}
        </span>
        <svg
          className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div
        id="refiner-fields"
        className={`${open ? 'flex' : 'hidden'} mt-2.5 flex-wrap items-end gap-2.5 lg:mt-0 lg:flex lg:flex-nowrap`}
      >
        <Field label="RPC" className="min-w-[92px] flex-1">
          <input
            type="text"
            value={value.registration_number}
            onChange={(e) => set('registration_number', e.target.value.toUpperCase())}
            placeholder="TG..."
            aria-label="RPC"
            autoComplete="off"
            spellCheck={false}
            className={INPUT_CLASS}
          />
        </Field>

        <Field label="Name" className="min-w-[122px] flex-1">
          <input
            type="text"
            value={value.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Name"
            aria-label="Name"
            autoComplete="off"
            className={INPUT_CLASS}
          />
        </Field>

        <Field label="Father Name" className="min-w-[122px] flex-1">
          <input
            type="text"
            value={value.father_name}
            onChange={(e) => set('father_name', e.target.value)}
            placeholder="Father"
            aria-label="Father Name"
            autoComplete="off"
            className={INPUT_CLASS}
          />
        </Field>

        <Field label="Gender" className="min-w-[128px]">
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

        <Field label="Status" className="min-w-[168px]">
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

        <Field label="Valid Till" className="min-w-[138px]">
          <DatePicker value={value.valid_till} onChange={(iso) => set('valid_till', iso)} placeholder="DD/MM/YYYY" />
        </Field>

        {active && (
          <button
            type="button"
            onClick={onClear}
            className="h-8 cursor-pointer self-end rounded-full border px-3 text-[0.75rem] font-semibold transition-colors hover:bg-[rgba(239,68,68,0.12)]"
            style={{ borderColor: 'rgba(239,68,68,0.35)', background: 'var(--t-bg)', color: 'var(--t-ink)' }}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
