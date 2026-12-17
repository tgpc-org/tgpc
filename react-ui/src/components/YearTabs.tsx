/**
 * Year chips for Notices and Dispatch. Brand green fill for the selected
 * year, surface fill otherwise, with the item count in parentheses.
 */
export interface YearCount {
  year: string;
  count: number;
}

export default function YearTabs({
  years,
  value,
  onChange,
}: {
  years: YearCount[];
  value: string;
  onChange: (year: string) => void;
  label?: string;
}) {
  if (years.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Filter by year"
      className="-mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 py-0.5 text-xs sm:flex-wrap"
      style={{
        scrollbarWidth: 'thin',
        scrollbarColor: 'var(--t-border) transparent',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {years.map((y) => {
        const on = y.year === value;
        return (
          <button
            key={y.year}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(y.year)}
            className="min-h-9 cursor-pointer whitespace-nowrap rounded-lg border-none px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-8"
            style={
              on
                ? { background: '#00cc66', color: 'var(--t-ink)' }
                : { background: 'var(--t-surface)', color: 'var(--t-ink-soft)' }
            }
          >
            {y.year} ({y.count})
          </button>
        );
      })}
    </div>
  );
}
