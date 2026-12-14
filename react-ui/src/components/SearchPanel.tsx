import type { ChangeEvent, ReactNode } from 'react';
import { Input } from '@cloudflare/kumo';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { CATEGORIES, CATEGORY_LABELS, type Category } from '../data/records';

interface Props {
  query: string;
  onQuery: (v: string) => void;
  category: Category | 'all';
  onCategory: (v: Category | 'all') => void;
  count: number;
  total: number;
  /** Refiners, rendered under the category row so the whole filter set is one panel. */
  children?: ReactNode;
}

function Chip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? 'shrink-0 rounded-[4px] border border-kumo-line bg-kumo-fill px-2.5 py-1 text-[12px] font-medium text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus sm:py-0.5'
          : 'shrink-0 rounded-[4px] border border-transparent px-2.5 py-1 text-[12px] text-kumo-subtle hover:bg-kumo-tint hover:text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus sm:py-0.5'
      }
    >
      {children}
    </button>
  );
}

export default function SearchPanel({
  query,
  onQuery,
  category,
  onCategory,
  count,
  total,
  children,
}: Props) {
  return (
    <section className={`border-b border-kumo-hairline px-4 pt-7 ${children ? 'pb-4' : 'pb-7'}`}>
      <div className="mx-auto max-w-6xl">
        <h1 className="text-[22px] font-semibold tracking-tight text-kumo-strong">
          Pharmacist registry
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] text-kumo-subtle">
          Search {total.toLocaleString('en-IN')} registered pharmacists of Telangana by name,
          registration number or father&apos;s name.
        </p>

        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => e.preventDefault()}
          role="search"
        >
          <div className="relative flex-1">
            <MagnifyingGlassIcon
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-kumo-subtle"
            />
            <Input
              value={query}
              onChange={(e: ChangeEvent<HTMLInputElement>) => onQuery(e.target.value)}
              placeholder="Name, TS number, or father's name"
              aria-label="Search the registry"
              autoComplete="off"
              spellCheck={false}
              className="w-full pl-9"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-[6px] bg-tgpc-green px-4 py-2.5 text-[13px] font-semibold text-tgpc-ink transition-colors hover:bg-tgpc-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus sm:py-0"
          >
            Search
          </button>
        </form>

        <div className="mt-3 flex items-center gap-2">
          <span className="shrink-0 text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            Category
          </span>
          {/* Mobile scrolls the chips; the fade edge says so instead of clipping a label. */}
          <div className="min-w-0 flex-1 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-1.75rem),transparent)] [scrollbar-width:none] sm:overflow-visible sm:[mask-image:none]">
            <div className="flex items-center gap-1">
              <Chip active={category === 'all'} onClick={() => onCategory('all')}>
                All
              </Chip>
              {CATEGORIES.map((c) => (
                <Chip key={c} active={category === c} onClick={() => onCategory(c)}>
                  {CATEGORY_LABELS[c]}
                </Chip>
              ))}
            </div>
          </div>
          <span className="hidden shrink-0 text-[12px] tabular-nums text-kumo-subtle sm:inline">
            {count.toLocaleString('en-IN')} matching
          </span>
        </div>

        {children}
      </div>
    </section>
  );
}
