/**
 * Registry search field: a large card-style input that searches automatically
 * after 3 characters (debounced by Registry); Enter runs it immediately. A
 * short hint explains the minimum length, and Clear resets the whole search.
 */
import type { KeyboardEvent } from 'react';
import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react';

interface Props {
  query: string;
  onQuery: (v: string) => void;
  /** True once a search has been submitted/run — drives Clear. */
  searched: boolean;
  onSearch: () => void;
  onReset: () => void;
}

export default function SearchPanel({ query, onQuery, searched, onSearch, onReset }: Props) {
  const len = query.trim().length;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSearch();
    }
  };

  return (
    <div className="card p-2 transition-colors focus-within:border-[#00cc66]">
      <div className="flex items-center gap-2 rounded-xl px-2 focus-within:bg-[var(--t-surface)] sm:gap-3 sm:px-3">
        <MagnifyingGlassIcon
          size={20}
          className="pointer-events-none shrink-0 text-[var(--t-muted)]"
          aria-hidden="true"
        />
        <label htmlFor="tgpc-search" className="sr-only">
          Search by name or Registered Pharmacist Certificate (RPC) number
        </label>
        <input
          id="tgpc-search"
          type="text"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search by name or RPC number…"
          aria-label="Search"
          aria-describedby="tgpc-search-hint"
          autoComplete="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 bg-transparent text-base text-[var(--t-ink)] outline-none placeholder:text-[var(--t-faint)]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQuery('')}
            aria-label="Clear search text"
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
          >
            <XIcon size={16} aria-hidden="true" />
          </button>
        ) : (
          <span className="kbd mr-1 hidden sm:inline-flex" aria-hidden="true">
            /
          </span>
        )}
      </div>

      <div
        className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-2 pt-2 sm:px-3"
        style={{ borderColor: 'var(--t-border-soft)' }}
      >
        <p
          id="tgpc-search-hint"
          className={`text-xs ${
            len > 0 && len < 3 ? 'font-semibold text-[var(--t-ink)]' : 'text-[var(--t-muted)]'
          }`}
          aria-live="polite"
        >
          {len > 0 && len < 3
            ? 'Type at least 3 characters'
            : 'Searches run automatically as you type — press Enter to search now.'}
        </p>
        {searched ? (
          <button
            type="button"
            onClick={onReset}
            className="btn btn-ghost min-h-8 px-2 text-xs"
          >
            Reset search
          </button>
        ) : null}
      </div>
    </div>
  );
}
