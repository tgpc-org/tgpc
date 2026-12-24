/**
 * Status pill with an indicator dot: live (green ring), loading (muted), or
 * danger/offline (red). Text stays ink; the hue lives in the tint and dot.
 */
import type { ComponentProps } from 'react';
import { cn } from './cn';

export type PillTone = 'live' | 'loading' | 'danger';

const TONE_STYLE: Record<PillTone, { background: string; borderColor: string; dot: string; ring?: string }> = {
  live: {
    background: 'var(--t-primary-soft)',
    borderColor: 'var(--t-primary-border)',
    dot: 'var(--t-primary)',
    ring: 'var(--t-primary-soft)',
  },
  loading: {
    background: 'var(--t-surface)',
    borderColor: 'var(--t-border)',
    dot: 'var(--t-muted)',
  },
  danger: {
    background: 'var(--t-danger-soft)',
    borderColor: 'var(--t-danger-border)',
    dot: 'var(--t-danger)',
  },
};

export function Pill({
  tone = 'live',
  className,
  children,
  ...props
}: ComponentProps<'span'> & { tone?: PillTone }) {
  const palette = TONE_STYLE[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[0.64rem] font-bold uppercase leading-none tracking-[0.06em] text-[var(--t-ink)]',
        className,
      )}
      style={{ background: palette.background, borderColor: palette.borderColor }}
      {...props}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{
          background: palette.dot,
          boxShadow: palette.ring ? `0 0 0 2.5px ${palette.ring}` : undefined,
        }}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}
