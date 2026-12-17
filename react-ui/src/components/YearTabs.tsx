/**
 * Year filter tabs for Notices and Dispatch: a compact segmented control with
 * the selected year raised in a card and the item count in mono tabular digits.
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
      className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl p-1"
      style={{ background: 'var(--t-surface)', scrollbarWidth: 'none' }}
    >
      {years.map((y) => {
        const on = y.year === value;
        return (
          <button
            key={y.year}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(y.year)}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border-none px-3 py-1.5 text-xs font-semibold transition-colors"
            style={
              on
                ? {
                    background: 'var(--t-card)',
                    color: 'var(--t-ink)',
                    boxShadow: '0 1px 2px rgba(15,23,42,0.12)',
                  }
                : { background: 'transparent', color: 'var(--t-muted)' }
            }
          >
            {y.year}
            <span className="font-mono text-[0.65rem] font-medium tabular-nums opacity-65">({y.count})</span>
          </button>
        );
      })}
    </div>
  );
}
