/**
 * Token-styled surface primitives in the spirit of shadcn/ui: source we own,
 * no prebuilt kit stylesheet, every colour drawn from `--t-*`.
 */
import type { ComponentProps } from 'react';
import { cn } from './cn';

type CardTone = 'default' | 'muted' | 'gradient';

export function Card({
  tone = 'default',
  className,
  style,
  ...props
}: ComponentProps<'div'> & { tone?: CardTone }) {
  return (
    <div
      className={cn(
        tone === 'default' ? 'card' : tone === 'muted' ? 'card-muted' : 'rounded-2xl border',
        className,
      )}
      style={
        tone === 'gradient'
          ? {
              background: 'linear-gradient(180deg, var(--t-card) 0%, var(--t-surface-2) 100%)',
              borderColor: 'var(--t-border)',
              boxShadow: 'var(--t-shadow-card)',
              ...style,
            }
          : style
      }
      {...props}
    />
  );
}
