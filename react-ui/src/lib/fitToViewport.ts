/**
 * Size a scrollable list to the space between itself and the shell footer.
 *
 * The shell (header + fixed footer) supplies its own height, so every list
 * used to hardcode the leftover: `max-height:calc(100vh - 240px)`. That magic
 * number was wrong on every device whose header/footer height differed and had
 * to be re-tuned whenever the shell changed — the list either stopped short of
 * the full viewport or slid under the footer.
 *
 * `availableHeight` is the pure arithmetic; `useFitToViewport` measures the
 * live DOM and re-measures on resize / content changes. It uses a callback ref
 * so lists rendered after a loading state attach their observer as soon as
 * they appear.
 */
import { useCallback, useEffect, useState } from 'react';

/** Gap kept between the bottom of the list and the footer, in px. */
export const FIT_GAP = 10;

/**
 * Pixels a list can occupy before it would touch the footer.
 *
 * Clamped at 0: a zero/negative result means the footer is above the list
 * (short viewport), and a negative max-height would break layout.
 */
export function availableHeight(boxTop: number, footerTop: number): number {
  return Math.max(0, footerTop - boxTop - FIT_GAP);
}

/**
 * Returns a ref to attach to the scroll container and the measured
 * max-height for it (`null` = unconstrained, the pre-measure state).
 */
export function useFitToViewport<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [maxHeight, setMaxHeight] = useState<number | null>(null);
  const ref = useCallback((node: T | null) => setEl(node), []);

  useEffect(() => {
    if (!el) return;
    const measure = () => {
      const boxTop = el.getBoundingClientRect().top;
      const footer = document.querySelector('footer');
      const footerTop = footer ? footer.getBoundingClientRect().top : window.innerHeight;
      const available = availableHeight(boxTop, footerTop);
      if (available > 0) setMaxHeight(available);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    const footer = document.querySelector('footer');
    if (footer) ro?.observe(footer);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [el]);

  return { ref, maxHeight };
}
