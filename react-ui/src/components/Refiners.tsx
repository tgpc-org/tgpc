/**
 * Result refiners: RPC / name / father name / gender / status / valid-till.
 *
 * Mirrors the live panel (../ui/src/lib/components/Refiners.svelte) in fields
 * and semantics, but stays in the Cloudflare-dense idiom: 32px controls,
 * hairline borders, 10px uppercase labels. Mobile collapses behind a toggle;
 * desktop shows the row inline.
 */
import { useState, type ReactNode } from 'react';
import { CaretDownIcon, CaretUpIcon, FunnelSimpleIcon } from '@phosphor-icons/react';
import { Input } from '@cloudflare/kumo';

export interface AdvancedFilters {
  registration_number: string;
  name: string;
  father_name: string;
  gender: '' | 'Male' | 'Female';
  status: '' | 'Active' | 'Inactive';
  /** Typed as DD/MM/YYYY, the same format the live DatePicker takes. */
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
  /** Set when the typed date cannot be parsed — the field is marked, not applied. */
  dateInvalid: boolean;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[10px] uppercase tracking-[0.12em] text-kumo-subtle">{label}</span>
      {children}
    </label>
  );
}

interface Option<T extends string> {
  value: T;
  label: string;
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
    <div
      role="group"
      aria-label={label}
      className="flex h-8 items-center gap-0.5 rounded-[6px] border border-kumo-line bg-kumo-base p-0.5"
    >
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={
              on
                ? 'h-full flex-1 rounded-[4px] bg-kumo-fill px-1 text-[11px] font-medium text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-kumo-focus'
                : 'h-full flex-1 rounded-[4px] px-1 text-[11px] text-kumo-subtle hover:text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-kumo-focus'
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const INPUT_CLASS = 'h-8 w-full px-2 text-[12px]';

export default function Refiners({ value, onChange, onClear, dateInvalid }: Props) {
  const [open, setOpen] = useState(false);
  const active = activeFilterCount(value);

  const set = <K extends keyof AdvancedFilters>(key: K, v: AdvancedFilters[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="mt-4 border-t border-kumo-hairline pt-3">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="refiner-fields"
          className="flex min-h-9 items-center gap-1.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-kumo-subtle lg:min-h-0 lg:hidden"
        >
          <FunnelSimpleIcon size={12} />
          Refine
          {active > 0 && (
            <span className="rounded-[3px] bg-tgpc-green-tint px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-kumo-strong">
              {active} active
            </span>
          )}
          {open ? <CaretUpIcon size={11} /> : <CaretDownIcon size={11} />}
        </button>

        <span className="hidden items-center gap-2 lg:flex">
          <span className="flex items-center gap-1.5">
            <FunnelSimpleIcon size={12} className="text-kumo-subtle" />
            <span className="text-[10px] uppercase tracking-[0.12em] text-kumo-subtle">
              Refine
            </span>
          </span>
          {active > 0 && (
            <span className="rounded-[3px] bg-tgpc-green-tint px-1.5 py-0.5 text-[10px] text-kumo-strong">
              {active} active
            </span>
          )}
        </span>

        {active > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="ml-auto rounded-full border border-tgpc-red/35 px-2.5 py-0.5 text-[11px] font-medium text-kumo-strong transition-colors hover:bg-tgpc-red-tint lg:ml-3"
          >
            Clear
          </button>
        )}
      </div>

      <div
        id="refiner-fields"
        className={`${open ? 'grid' : 'hidden'} mt-2.5 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:mt-2.5 lg:grid lg:grid-cols-[1fr_1.2fr_1.2fr_1fr_1.15fr_1fr]`}
      >
        <Field label="RPC">
          <Input
            value={value.registration_number}
            onChange={(e) => set('registration_number', e.target.value.toUpperCase())}
            placeholder="TG…"
            autoComplete="off"
            spellCheck={false}
            className={INPUT_CLASS}
          />
        </Field>

        <Field label="Name">
          <Input
            value={value.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Name"
            autoComplete="off"
            className={INPUT_CLASS}
          />
        </Field>

        <Field label="Father name">
          <Input
            value={value.father_name}
            onChange={(e) => set('father_name', e.target.value)}
            placeholder="Father"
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
              { value: 'Male', label: 'M' },
              { value: 'Female', label: 'F' },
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
              { value: 'Inactive', label: 'Inactive' },
            ]}
          />
        </Field>

        <Field label="Valid till">
          <Input
            value={value.valid_till}
            onChange={(e) => set('valid_till', e.target.value)}
            placeholder="DD/MM/YYYY"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={dateInvalid}
            className={`${INPUT_CLASS} ${dateInvalid ? 'ring-1 ring-tgpc-red/50' : ''}`}
          />
        </Field>
      </div>

      {dateInvalid && (
        <p className="mt-1.5 text-[11px] text-kumo-subtle">Valid till is not applied — use DD/MM/YYYY.</p>
      )}
    </div>
  );
}
