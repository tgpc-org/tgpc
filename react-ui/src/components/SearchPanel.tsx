/**
 * Registry search field — a port of the live `SearchForm.svelte`: an
 * underline field (no box), a SEARCH button that appears once there is text
 * (disabled below 3 characters, with a hint saying why), and a Clear button
 * once a search has run. Typing is instant; the parent debounces the fetch
 * and canonicalises the URL.
 */
import type { KeyboardEvent } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';

interface Props {
  query: string;
  onQuery: (v: string) => void;
  /** True once a search has been submitted/run — drives Clear + button tint. */
  searched: boolean;
  onSearch: () => void;
  onReset: () => void;
}

export default function SearchPanel({ query, onQuery, searched, onSearch, onReset }: Props) {
  const len = query.trim().length;

  // Brand fills carry ink text: white on brand green is only 2.1:1.
  const buttonBg = len < 3 ? 'var(--t-surface)' : searched ? 'rgba(0,204,102,0.14)' : '#00cc66';

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSearch();
    }
  };

  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
      <div className="flex w-full min-w-0 items-center border-b-2 border-[var(--t-border)] transition-colors focus-within:border-[#00cc66]">
        <div className="relative min-h-[2rem] min-w-0 flex-1">
          <MagnifyingGlassIcon
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[#9ca3af]"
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
            placeholder="Search by Name or Registered Pharmacist Certificate (RPC) Number"
            aria-label="Search"
            autoComplete="off"
            spellCheck={false}
            className={`w-full bg-transparent py-1.5 pl-9 text-[0.95rem] outline-none max-sm:text-base ${searched ? 'pr-36' : 'pr-16'}`}
          />
          {query.trim() && (
            <div className="absolute right-0.5 top-1/2 z-10 flex -translate-y-1/2 items-center gap-1">
              <button
                type="button"
                onClick={onSearch}
                disabled={len < 3}
                className={`cursor-pointer rounded border-none transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  searched ? 'px-2.5 py-1.5 text-[0.7rem] font-semibold' : 'px-3 py-1.5 text-[0.75rem] font-bold'
                }`}
                style={{ background: buttonBg, color: len >= 3 ? 'var(--t-ink)' : 'var(--t-muted)' }}
              >
                SEARCH
              </button>
              {searched && (
                <button
                  type="button"
                  onClick={onReset}
                  className="cursor-pointer rounded border-none px-2.5 py-1.5 text-[0.7rem] font-semibold uppercase transition-colors"
                  style={{ background: 'rgba(239,68,68,0.12)', color: 'var(--t-ink)' }}
                >
                  Clear
                </button>
              )}
            </div>
          )}
          {len > 0 && len < 3 && (
            <>
              {/* The SEARCH button sits disabled below 3 chars; this says why
                  instead of leaving the tap doing nothing. */}
              <p aria-live="polite" className="sr-only">
                Type at least 3 characters to search
              </p>
              <span
                className="absolute -bottom-4 right-0.5 z-10 whitespace-nowrap text-[0.65rem]"
                style={{ color: 'var(--t-muted)' }}
              >
                Type at least 3 characters
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
