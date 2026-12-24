/**
 * Segmented toggle group (the app's tab-like control): pressed state is
 * exposed with `aria-pressed` inside a labelled group, matching the existing
 * filter/admin controls.
 */
import type { ReactNode } from 'react';
import { cn } from './cn';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Tint (CSS colour value) when this option is selected. */
  activeBg?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
  itemClassName,
}: {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  itemClassName?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('segmented', className)}>
      {options.map((option) => {
        const on = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(option.value)}
            className={cn('segmented-btn', itemClassName)}
            style={on ? { background: option.activeBg ?? 'var(--t-card)', color: 'var(--t-ink)' } : undefined}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
