/**
 * Shared search field for the Notices and Dispatch pages. The registry has its
 * own submit/clear semantics, so it keeps SearchPanel.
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
        size={17}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--t-muted)]"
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
        className="input h-11 pl-10 pr-11"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
        >
          <XIcon size={15} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
