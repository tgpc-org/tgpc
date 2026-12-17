/**
 * Registry search field. Searching is automatic after 3 characters (debounced
 * by Registry); Enter runs it immediately. A short hint explains the minimum
 * length without overlaying the results, and Clear resets the whole search.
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
    <div className="w-full">
      <div className="flex w-full min-w-0 items-center border-b-2 border-[var(--t-border)] transition-colors focus-within:border-[#00cc66]">
        <div className="relative min-h-[2.5rem] min-w-0 flex-1">
          <MagnifyingGlassIcon
            size={17}
            className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[var(--t-faint)]"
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
            placeholder="Search by name or RPC number"
            aria-label="Search"
            aria-describedby="tgpc-search-hint"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent py-2 pl-9 pr-10 text-[1rem] text-[var(--t-ink)] outline-none placeholder:text-[var(--t-faint)] max-sm:text-base"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQuery('')}
              aria-label="Clear search text"
              className="absolute right-0.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-none text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)]"
            >
              <XIcon size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-1 flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p
          id="tgpc-search-hint"
          className={`text-xs ${len > 0 && len < 3 ? 'font-medium text-[var(--t-ink-soft)]' : 'text-[var(--t-muted)]'}`}
          aria-live="polite"
        >
          {len > 0 && len < 3
            ? 'Type at least 3 characters'
            : 'Searches run automatically; press Enter to search now.'}
        </p>
        {searched ? (
          <button
            type="button"
            onClick={onReset}
            className="cursor-pointer rounded px-1.5 py-0.5 text-xs font-semibold text-[var(--t-muted)] transition-colors hover:bg-[rgba(239,68,68,0.12)] hover:text-[var(--t-ink)]"
          >
            Clear search
          </button>
        ) : null}
      </div>
    </div>
  );
}
