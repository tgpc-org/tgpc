/**
 * Button wrapper over the global `.btn` component classes, with a shadcn-style
 * `variant` prop and `asChild` support for Radix triggers and links. Renders a
 * real `<button type="button">` by default so forms never submit by accident.
 */
import type { ComponentProps } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'outline' | 'soft' | 'ghost' | 'successSoft' | 'dangerSoft';
export type ButtonSize = 'sm' | 'md';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  outline: 'btn-outline',
  soft: 'btn-soft',
  ghost: 'btn-ghost',
  successSoft: 'btn-success-soft',
  dangerSoft: 'btn-danger-soft',
};

export function Button({
  variant = 'outline',
  size = 'md',
  asChild = false,
  type,
  className,
  ...props
}: ComponentProps<'button'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type={asChild ? undefined : (type ?? 'button')}
      className={cn('btn', VARIANT_CLASS[variant], size === 'sm' && 'min-h-9', className)}
      {...props}
    />
  );
}
