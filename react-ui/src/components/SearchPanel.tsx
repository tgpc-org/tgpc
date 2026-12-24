/**
 * Registry search field: an elevated command-bar style input. Searches run
 * automatically after 3 characters (debounced by Registry); Enter runs the
 * query immediately. A short hint explains the minimum length, and Reset clears
 * the whole search.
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
    <div className="card-elevated search-shell p-2">
      <div className="flex items-center gap-2.5 px-1.5 sm:gap-3 sm:px-2">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
          style={{ background: 'var(--t-primary-soft)', color: 'var(--t-primary)' }}
          aria-hidden="true"
        >
          <MagnifyingGlassIcon size={19} />
        </span>
        <label htmlFor="tgpc-search" className="sr-only">
          Search by name or Registered Pharmacist Certificate (RPC) number
        </label>
        <input
          id="tgpc-search"
          type="text"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search name or RPC number…"
          aria-label="Search"
          aria-describedby="tgpc-search-hint"
          autoComplete="off"
          spellCheck={false}
          className="h-12 min-w-0 flex-1 bg-transparent text-base font-medium text-[var(--t-ink)] outline-none placeholder:font-normal placeholder:text-[var(--t-faint)] sm:text-[1.05rem]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQuery('')}
            aria-label="Clear search text"
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
          >
            <XIcon size={17} aria-hidden="true" />
          </button>
        ) : (
          <span className="kbd mr-1 hidden sm:inline-flex" aria-hidden="true">
            /
          </span>
        )}
        {searched ? (
          <button
            type="button"
            onClick={onReset}
            className="btn btn-ghost shrink-0 px-2 text-xs sm:hidden"
          >
            Reset
          </button>
        ) : null}
      </div>

      <div
        className={`mt-1.5 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-2.5 pt-2 sm:flex sm:px-3 ${
          searched ? 'hidden' : 'flex'
        }`}
        style={{ borderColor: 'var(--t-border)' }}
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
          <button type="button" onClick={onReset} className="btn btn-ghost ml-auto hidden min-h-8 px-2 text-xs sm:inline-flex">
            Reset search
          </button>
        ) : null}
      </div>
    </div>
  );
}
