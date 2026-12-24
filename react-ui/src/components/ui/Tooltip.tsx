/**
 * Small token-styled tooltip: opens on hover (short delay) and keyboard focus,
 * portals a fixed-position bubble with collision flipping, and wires the
 * trigger with `aria-describedby`. Kept dependency-free on purpose — the
 * Radix tooltip primitive cost ~8 KB gz against the 390 KB budget.
 */
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Slot } from '@radix-ui/react-slot';
import { cn } from './cn';

type Side = 'top' | 'bottom' | 'auto';

export function Tooltip({
  content,
  children,
  side = 'auto',
  className,
}: {
  content: ReactNode;
  children: ReactElement;
  side?: Side;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const id = useId();

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const openNow = () => {
    clearTimer();
    setOpen(true);
  };

  const scheduleOpen = () => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setOpen(true);
    }, 200);
  };

  const hide = () => {
    clearTimer();
    setOpen(false);
  };

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    const place = () => {
      const trigger = triggerRef.current;
      const bubble = bubbleRef.current;
      if (!trigger || !bubble) return;
      const t = trigger.getBoundingClientRect();
      const b = bubble.getBoundingClientRect();
      const gap = 6;
      const pad = 8;
      let top = side === 'bottom' ? t.bottom + gap : t.top - b.height - gap;
      if (side === 'auto' && top < pad) top = t.bottom + gap;
      if (top + b.height > window.innerHeight - pad) top = Math.max(pad, t.top - b.height - gap);
      const centred = t.left + t.width / 2 - b.width / 2;
      const left = Math.min(Math.max(centred, pad), Math.max(pad, window.innerWidth - b.width - pad));
      setCoords({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, side, content]);

  return (
    <>
      <Slot
        ref={triggerRef}
        aria-describedby={open ? id : undefined}
        onMouseEnter={scheduleOpen}
        onMouseLeave={hide}
        onFocus={openNow}
        onBlur={hide}
        onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
          if (event.key === 'Escape') hide();
        }}
      >
        {children}
      </Slot>
      {open
        ? createPortal(
            <div
              ref={bubbleRef}
              id={id}
              role="tooltip"
              className={cn(
                'animate-fade-up pointer-events-none fixed z-50 max-w-xs rounded-lg border px-2.5 py-1.5 text-xs leading-snug shadow-lg',
                className,
              )}
              style={{
                top: coords?.top ?? -9999,
                left: coords?.left ?? -9999,
                visibility: coords ? 'visible' : 'hidden',
                background: 'var(--t-card)',
                borderColor: 'var(--t-border)',
                color: 'var(--t-ink)',
              }}
            >
              {content}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
