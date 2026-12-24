/**
 * Radix Popover styled with `--t-*` tokens: focus return, Escape, outside
 * click and collision-aware positioning come from the primitive; the visual
 * shell stays in our design system.
 */
import * as PopoverPrimitive from '@radix-ui/react-popover';
import type { ComponentProps } from 'react';
import { cn } from './cn';

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverClose = PopoverPrimitive.Close;

export function PopoverContent({
  className,
  style,
  align = 'start',
  sideOffset = 8,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          'animate-fade-up z-50 max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-2xl border p-4 focus:outline-none',
          className,
        )}
        style={{
          background: 'var(--t-card)',
          borderColor: 'var(--t-border)',
          boxShadow: 'var(--t-shadow-pop)',
          ...style,
        }}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
