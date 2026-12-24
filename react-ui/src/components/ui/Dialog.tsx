/**
 * Radix Dialog parts with token-styled overlay. Modal behaviour (focus trap,
 * Escape, scroll lock) stays in the primitive; consumers supply layout classes
 * for sheet vs centred positioning.
 */
import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { ComponentProps } from 'react';
import { cn } from './cn';

export const Dialog = DialogPrimitive.Root;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;

export function DialogOverlay({
  className,
  style,
  ...props
}: ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      className={cn('fixed inset-0 z-40 backdrop-blur-[2px]', className)}
      style={{ background: 'var(--t-overlay)', ...style }}
      {...props}
    />
  );
}

export function DialogContent({ className, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  return <DialogPrimitive.Content className={cn('focus:outline-none', className)} {...props} />;
}
