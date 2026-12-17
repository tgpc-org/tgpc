/**
 * Registry snapshot panel for the Search page. Total/active/inactive and the
 * last-sync age sit on the summary row; the category breakdown is a compact
 * wrap of pills underneath. Every value comes from `/api/stats`; before the
 * first payload lands the tiles show `0`.
 *
 * Once results are shown (`searched`), the category breakdown collapses into a
 * single "Categories" button so the list stays readable — the full detail is still
 * available by clicking each pill or via the drawer.
 */
import { CATEGORY_COLORS } from '../lib/colors';
import { CATEGORIES, type Stats } from '../lib/types';

interface Props {
  stats: Stats | null;
  /** `last_sync` rendered in fixed IST; '' when unavailable. */
  lastSync: string;
  /** Compact aging/stale suffix ("41h ago"); empty while fresh. */
  freshnessLabel: string;
  /** Whether the snapshot is stale (drives the warning tooltip). */
  stale: boolean;
  /** Status dot colour for the Last sync tile (brand green / red). */
  statusDot: string;
  /** Expanded category breakdown (full pills). Default `true` when not searched. */
  expanded?: boolean;
  /** Toggle the category breakdown on/off. Called when `expanded` flips. */
  onToggle?: () => void;
}

function val(stats: Stats | null, key: keyof Stats): string {
  return stats ? stats[key].toLocaleString() : '0';
}

export default function StatsStrip({
  stats,
  lastSync,
  freshnessLabel,
  stale,
  statusDot,
  expanded = true,
  onToggle,
}: Props) {
  const sortedCategories = stats
    ? [...CATEGORIES].sort((a, b) => (stats[b] ?? 0) - (stats[a] ?? 0))
    : CATEGORIES;

  return (
    <section
      aria-label="Registry statistics"
      className="rounded-xl border border-[var(--t-border)] px-3 py-3 sm:px-4"
      style={{ background: 'var(--t-surface-2)' }}
    >
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <div>
          <div className="type-label">Total RPh</div>
          <div className="text-2xl font-bold leading-tight tabular-nums text-[var(--t-ink)]">
            {val(stats, 'total')}
          </div>
        </div>
        <div>
          <div className="type-label">Active</div>
          <div className="text-lg font-bold leading-tight tabular-nums text-[var(--t-ink)]">
            {val(stats, 'active')}
          </div>
        </div>
        <div>
          <div className="type-label">Inactive</div>
          <div className="text-lg font-bold leading-tight tabular-nums text-[var(--t-ink)]">
            {val(stats, 'inactive')}
          </div>
        </div>
        <div className="ml-auto min-w-0">
          <div className="type-label flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: statusDot }}
              aria-hidden="true"
            />
            Last sync
          </div>
          <div
            className="text-xs font-medium text-[var(--t-ink)]"
            title={
              stale
                ? 'The pipeline has not synced for over 3 days; this snapshot may be out of date'
                : undefined
            }
          >
            <span className="tabular-nums">{lastSync || '—'}</span>
            {freshnessLabel ? (
              <span className="text-[var(--t-muted)]"> · {freshnessLabel}</span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--t-border-soft)] pt-2.5">
        {expanded ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider">
            {sortedCategories.map((cat) => {
              const color = CATEGORY_COLORS[cat];
              const dot = color === '#111827' ? 'var(--t-ink)' : color;
              return (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--t-ink)]"
                  style={{ background: `color-mix(in srgb, ${dot} 12%, transparent)` }}
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: dot }}
                    aria-hidden="true"
                  />
                  {cat}
                  <span className="tabular-nums font-semibold">{val(stats, cat)}</span>
                </span>
              );
            })}
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[0.65rem] font-bold uppercase tabular-nums"
            style={{ background: 'rgba(0,204,102,0.14)', color: 'var(--t-ink)' }}
          >
            Categories ({stats && Object.keys(stats).length || 0})
          </button>
        )}
      </div>
    </section>
  );
}
