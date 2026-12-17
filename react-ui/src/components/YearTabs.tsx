/**
 * Year filter pills for Notices and Dispatch — brand green fill for the
 * selected year, card fill otherwise, with the item count in parentheses.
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
      className="-mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 py-0.5 sm:flex-wrap"
      style={{ scrollbarWidth: 'none' }}
    >
      {years.map((y) => {
        const on = y.year === value;
        return (
          <button
            key={y.year}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(y.year)}
            className="inline-flex min-h-9 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
            style={
              on
                ? { background: '#00cc66', borderColor: '#00cc66', color: '#111827' }
                : { background: 'var(--t-card)', borderColor: 'var(--t-border)', color: 'var(--t-ink-soft)' }
            }
          >
            {y.year}
            <span className="ml-1.5 tabular-nums opacity-70">({y.count})</span>
          </button>
        );
      })}
    </div>
  );
}
