/**
 * Compact label / count chip. Token-based variants keep every badge readable
 * in light and dark mode; `asChild` lets a link or button carry the styling.
 */
import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from './cn';

export type BadgeVariant = 'surface' | 'outline' | 'primary' | 'danger' | 'info';
export type BadgeSize = 'none' | 'xs' | 'sm' | 'md';
export type BadgeShape = 'pill' | 'rounded';

const VARIANT_CLASS: Record<BadgeVariant, string> = {
  surface: 'border-[var(--t-border)] bg-[var(--t-surface)]',
  outline: 'border-[var(--t-border)] bg-[var(--t-card)]',
  primary: 'border-[var(--t-primary-border)] bg-[var(--t-primary-soft)]',
  danger: 'border-[var(--t-danger-border)] bg-[var(--t-danger-soft)]',
  info: 'border-[var(--t-info-border)] bg-[var(--t-info-soft)]',
};

const SIZE_CLASS: Record<BadgeSize, string> = {
  none: '',
  xs: 'gap-1 px-1.5 py-0.5 text-[0.62rem]',
  sm: 'gap-1 px-2 py-1 text-[0.64rem]',
  md: 'gap-1 px-2.5 py-1 text-[0.6875rem]',
};

const SHAPE_CLASS: Record<BadgeShape, string> = {
  pill: 'rounded-full',
  rounded: 'rounded-lg',
};

export function Badge({
  variant = 'outline',
  size = 'sm',
  shape = 'pill',
  asChild = false,
  className,
  ...props
}: ComponentProps<'span'> & {
  variant?: BadgeVariant;
  size?: BadgeSize;
  shape?: BadgeShape;
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : 'span';
  return (
    <Comp
      className={cn(
        'inline-flex items-center border leading-none',
        SHAPE_CLASS[shape],
        SIZE_CLASS[size],
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    />
  );
}
