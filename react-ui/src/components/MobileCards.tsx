/**
 * Mobile result cards: photo, monospace RPC button stretched over the whole
 * card, status badge, category badge, gender and valid-till meta. Exactly one
 * button per card keeps the whole card an accessible target.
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

function categoryColor(cat: string): string {
  const c = CATEGORY_COLORS[cat as keyof typeof CATEGORY_COLORS];
  if (!c || c === '#111827') return 'var(--t-ink)';
  return c;
}

function StatusBadge({ status }: { status: string }) {
  const active = status === 'Active';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold"
      style={{
        background: active ? 'var(--t-primary-soft)' : 'var(--t-danger-soft)',
        borderColor: active ? 'var(--t-primary-border)' : 'var(--t-danger-border)',
        color: 'var(--t-ink)',
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: active ? 'var(--t-primary)' : 'var(--t-danger)' }}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}

export default function MobileCards({ rows, onOpen }: Props) {
  return (
    <div className="animate-fade-up space-y-2.5" data-testid="mobile-results">
      {rows.map((r) => (
        <div
          key={r.registration_number}
          className="card relative flex gap-3 p-3.5 text-[0.875rem] transition-colors active:bg-[var(--t-hover)]"
          style={{ contentVisibility: 'auto', containIntrinsicSize: '156px' }}
        >
          <div
            className="relative flex h-16 w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--t-border)] text-[0.8rem] font-semibold text-[var(--t-muted)]"
            style={{ background: 'linear-gradient(145deg, var(--t-surface) 0%, var(--t-card) 100%)' }}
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
              width={52}
              height={64}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpen(r.registration_number)}
                className="inline-flex min-h-6 cursor-pointer items-center border-0 bg-transparent p-0 font-mono text-[0.75rem] font-semibold tabular-nums text-[var(--t-link)] hover:underline after:absolute after:inset-0 after:rounded-2xl after:content-['']"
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
            <div className="mt-1 text-[0.9rem] font-semibold leading-snug text-[var(--t-ink)]">{r.name}</div>
            <div className="mt-0.5 text-[0.78rem] leading-snug text-[var(--t-muted)]">
              {r.father_name || '—'}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.72rem] text-[var(--t-muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--t-ink-soft)]">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: categoryColor(r.category) }}
                  aria-hidden="true"
                />
                {r.category}
              </span>
              {r.gender ? <span>{r.gender}</span> : null}
              {r.validity_date ? (
                <span>
                  Valid till <span className="font-mono tabular-nums text-[var(--t-ink-soft)]">{r.validity_date}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
