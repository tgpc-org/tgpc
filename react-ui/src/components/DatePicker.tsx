/**
 * Valid-till date field: a readonly combobox showing DD/MM/YYYY over an ISO
 * value, opening a month grid on focus. Arrow keys move by day/week, Home/End
 * jump to the month edges, and Escape closes without leaving the field.
 */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { CalendarBlankIcon, CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react';
import { MONTHS, formatDdMmYyyy } from '../lib/dates';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const NAV_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

function isoOf(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function ariaDate(d: Date): string {
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

interface Props {
  /** ISO yyyy-mm-dd value ('' when unset). */
  value: string;
  onChange: (iso: string) => void;
  placeholder?: string;
}

export default function DatePicker({ value, onChange, placeholder = 'DD/MM/YYYY' }: Props) {
  const display = formatDdMmYyyy(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Date>(() => new Date());
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wasOpen = useRef(false);

  // When the popover closes, hand focus back to the field it came from —
  // unless focus already moved to something else outside the picker.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    const t = window.setTimeout(() => {
      const ae = document.activeElement;
      if ((!ae || ae === document.body || (rootRef.current && rootRef.current.contains(ae))) && inputRef.current) {
        inputRef.current.focus();
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  // Click outside closes the popover.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const todayIso = isoOf(new Date());

  function cells(): Array<Date | null> {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const startDay = first.getDay();
    const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const out: Array<Date | null> = [];
    for (let i = 0; i < startDay; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(new Date(view.getFullYear(), view.getMonth(), d));
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }

  function cellStyle(d: Date): CSSProperties {
    const sel = value === isoOf(d);
    const isToday = value === '' && isoOf(d) === todayIso;
    if (sel) return { background: 'var(--t-primary)', color: 'var(--t-primary-fg)', borderRadius: 8, fontWeight: 700 };
    if (isToday) return { border: '1px solid var(--t-primary)', borderRadius: 8, color: 'var(--t-ink)' };
    return {};
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setOpen(false);
      e.stopPropagation();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    } else if (open && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      rootRef.current?.querySelector<HTMLElement>('button[data-date]:focus')?.click();
    }
  }

  function onDialogKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      setOpen(false);
      e.stopPropagation();
      return;
    }
    if (!NAV_KEYS.has(e.key)) return;
    const btn = (e.target as HTMLElement).closest?.('button[data-date]') as HTMLElement | null;
    if (!btn) return;
    e.preventDefault();
    const days = cells().filter((c): c is Date => c !== null);
    const [y, m, d] = (btn.getAttribute('data-date') || '').split('-').map(Number);
    const current = new Date(y, m - 1, d);
    let target: Date | null = null;
    if (e.key === 'ArrowLeft') target = addDays(current, -1);
    else if (e.key === 'ArrowRight') target = addDays(current, 1);
    else if (e.key === 'ArrowUp') target = addDays(current, -7);
    else if (e.key === 'ArrowDown') target = addDays(current, 7);
    else if (e.key === 'Home') target = days[0] || null;
    else if (e.key === 'End') target = days[days.length - 1] || null;
    if (!target) return;
    if (target < days[0]) target = days[0];
    if (target > days[days.length - 1]) target = days[days.length - 1];
    rootRef.current?.querySelector<HTMLButtonElement>(`button[data-date="${isoOf(target)}"]`)?.focus();
  }

  const select = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  return (
    <div className="relative w-full" ref={rootRef}>
      <input
        type="text"
        readOnly
        value={display}
        placeholder={placeholder}
        ref={inputRef}
        aria-haspopup="dialog"
        aria-expanded={open}
        role="combobox"
        aria-controls="datepicker-dialog"
        aria-label="Valid till date"
        onFocus={() => {
          setOpen(true);
          if (value) {
            const p = value.split('-').map(Number);
            if (p.length === 3 && p[1] >= 1 && p[1] <= 12) setView(new Date(p[0], p[1] - 1, 1));
          }
        }}
        onKeyDown={onInputKeyDown}
        className="input cursor-pointer pr-9 tabular-nums"
      />
      <CalendarBlankIcon
        size={16}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--t-muted)]"
        aria-hidden="true"
      />
      {open && (
        <div
          className="absolute left-0 top-full z-30 mt-1.5 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border p-3 lg:left-auto lg:right-0"
          role="dialog"
          id="datepicker-dialog"
          aria-label="Date picker"
          tabIndex={-1}
          onKeyDown={onDialogKeyDown}
          style={{
            background: 'var(--t-card)',
            borderColor: 'var(--t-border)',
            boxShadow: 'var(--t-shadow-pop)',
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
              aria-label="Previous month"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
            >
              <CaretLeftIcon size={16} aria-hidden="true" />
            </button>
            <span className="text-sm font-semibold text-[var(--t-ink)]">
              {MONTHS[view.getMonth()]} {view.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
              aria-label="Next month"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
            >
              <CaretRightIcon size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="mb-1 grid grid-cols-7 gap-y-0.5 text-center">
            {WEEKDAYS.map((w, i) => (
              <span key={i} aria-hidden="true" className="py-1 text-[0.65rem] font-semibold text-[var(--t-muted)]">
                {w}
              </span>
            ))}
            {cells().map((d, index) =>
              d ? (
                <button
                  key={isoOf(d)}
                  type="button"
                  onClick={() => select(isoOf(d))}
                  data-date={isoOf(d)}
                  aria-label={ariaDate(d)}
                  aria-pressed={value === isoOf(d)}
                  aria-current={isoOf(d) === todayIso ? 'date' : undefined}
                  className="h-8 cursor-pointer rounded-lg border-none bg-transparent text-[0.8rem] text-[var(--t-ink)] transition-colors hover:bg-[var(--t-surface)]"
                  style={cellStyle(d)}
                >
                  {d.getDate()}
                </button>
              ) : (
                <span key={`empty-${index}`} className="h-8" />
              ),
            )}
          </div>
          <div className="mt-2 flex items-center justify-between border-t pt-2" style={{ borderColor: 'var(--t-border)' }}>
            <button
              type="button"
              onClick={() => select(todayIso)}
              className="cursor-pointer border-none bg-transparent p-0 text-[0.7rem] font-semibold uppercase tracking-wide hover:underline"
              style={{ color: 'var(--t-link)' }}
            >
              Today
            </button>
            {value && (
              <button
                type="button"
                onClick={() => select('')}
                className="cursor-pointer rounded-md border-none px-2 py-1 text-[0.7rem] font-semibold uppercase"
                style={{ background: 'var(--t-danger-soft)', color: 'var(--t-ink)' }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
