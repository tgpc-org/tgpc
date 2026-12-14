/**
 * Year tabs for Notices and Dispatch. Same chip language as the registry's
 * category row: 28px targets on mobile, fade edge when the strip scrolls.
 */
export interface YearCount {
  year: string;
  count: number;
}

export default function YearTabs({
  years,
  value,
  onChange,
  label,
}: {
  years: YearCount[];
  value: string;
  onChange: (year: string) => void;
  label: string;
}) {
  return (
    <div className="mt-3 flex items-center gap-2">
      <span className="shrink-0 text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
        {label}
      </span>
      <div className="min-w-0 flex-1 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-1.75rem),transparent)] [scrollbar-width:none] sm:overflow-visible sm:[mask-image:none]">
        <div className="flex items-center gap-1">
          {years.map((y) => {
            const on = y.year === value;
            return (
              <button
                key={y.year}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(y.year)}
                className={
                  on
                    ? 'shrink-0 rounded-[4px] border border-kumo-line bg-kumo-fill px-2.5 py-1 text-[12px] font-medium tabular-nums text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus sm:py-0.5'
                    : 'shrink-0 rounded-[4px] border border-transparent px-2.5 py-1 text-[12px] tabular-nums text-kumo-subtle hover:bg-kumo-tint hover:text-kumo-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus sm:py-0.5'
                }
              >
                {y.year}
                <span className="ml-1 text-[10px] tabular-nums text-kumo-subtle">({y.count})</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
