/**
 * Mobile result cards — a port of the live `MobileCards.svelte`: larger
 * photo block, RPC button stretched over the whole card, status badge at
 * top-right, category badge, gender and "Valid till" meta.
 */
import { CATEGORY_COLORS } from '../lib/colors';
import type { PharmacistRecord } from '../lib/types';

interface Props {
  rows: PharmacistRecord[];
  onOpen: (reg: string) => void;
}

function initials(name: string | null | undefined): string {
  if (!name) return '—';
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || '—'
  );
}

/** Category colour as a dot: the hues themselves fail AA as small text. */
function categoryDot(cat: string): string {
  const c = CATEGORY_COLORS[cat as keyof typeof CATEGORY_COLORS];
  if (!c || c === '#111827') return 'var(--t-ink)';
  return c;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider"
      style={{
        background: status === 'Active' ? 'rgba(0,204,102,0.14)' : 'rgba(239,68,68,0.12)',
        color: 'var(--t-ink)',
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: status === 'Active' ? '#00cc66' : '#ef4444' }}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}

export default function MobileCards({ rows, onOpen }: Props) {
  return (
    <div className="space-y-2" data-testid="mobile-results">
      {rows.map((r) => (
        <div
          key={r.registration_number}
          className="relative flex gap-3 rounded-xl border border-[var(--t-surface)] bg-[var(--t-surface-3)] p-3 text-[0.875rem]"
          style={{ contentVisibility: 'auto', containIntrinsicSize: '150px' }}
        >
          <div
            className="relative flex h-14 w-12 shrink-0 items-center justify-center rounded-md bg-[var(--t-surface)] text-[0.875rem] font-semibold text-[var(--t-muted)]"
            aria-hidden="true"
          >
            {initials(r.name)}
            <img
              src={
                r.photo_sig
                  ? `/api/photo/${r.registration_number}?sig=${r.photo_sig}`
                  : `/api/photo/${r.registration_number}`
              }
              alt=""
              loading="lazy"
              decoding="async"
              width={48}
              height={58}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="absolute inset-0 h-full w-full rounded-md object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpen(r.registration_number)}
                className="inline-flex h-6 cursor-pointer items-center border-0 bg-transparent p-0 font-semibold tabular-nums text-[var(--t-link)] hover:underline after:absolute after:inset-0 after:rounded-xl after:content-['']"
                aria-label={`Open profile for ${r.registration_number}`}
              >
                {r.registration_number}
              </button>
              {r.status ? (
                <span className="shrink-0">
                  <StatusBadge status={r.status} />
                </span>
              ) : null}
            </div>
            <div className="mt-1 font-medium leading-snug text-[var(--t-ink)]">{r.name}</div>
            <div className="mt-0.5 text-[0.8rem] leading-snug text-[var(--t-muted)]">{r.father_name || '—'}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.75rem]">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider"
                style={{
                  background: `color-mix(in srgb, ${categoryDot(r.category)} 16%, transparent)`,
                  color: 'var(--t-ink)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: categoryDot(r.category) }}
                  aria-hidden="true"
                />
                {r.category}
              </span>
              {r.gender ? <span className="text-[var(--t-muted)]">{r.gender}</span> : null}
              {r.validity_date ? (
                <span className="text-[var(--t-muted)]">
                  Valid till <span className="tabular-nums">{r.validity_date}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
