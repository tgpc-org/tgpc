/**
 * Year chips for Notices and Dispatch — the live pages' pill row: brand
 * green fill for the selected year, surface fill otherwise, count in
 * parentheses. No label and no "All" tab: visitors browse by year.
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
  return (
    <div
      className="-mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 text-[0.75rem] sm:flex-wrap"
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
            className="cursor-pointer whitespace-nowrap rounded border-none px-2.5 py-1.5 text-[0.75rem] font-semibold transition-colors"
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
