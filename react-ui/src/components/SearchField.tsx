/**
 * Shared underline search field for the notices and dispatch pages. The
 * registry has its own submit/clear semantics, so it keeps SearchPanel.
 */
import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react';

export default function SearchField({
  id,
  value,
  onChange,
  placeholder,
  label,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative w-full">
      <MagnifyingGlassIcon
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--t-faint)]"
        aria-hidden="true"
      />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        className="w-full rounded-none border-x-0 border-t-0 border-b-2 border-[var(--t-border)] bg-transparent py-2 pl-9 pr-10 text-[0.95rem] text-[var(--t-ink)] outline-none transition-colors placeholder:text-[var(--t-faint)] focus:border-[#00cc66] max-sm:text-base"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-none text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)]"
        >
          <XIcon size={14} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
