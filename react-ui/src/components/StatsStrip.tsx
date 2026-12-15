/**
 * Registry statistics strip, rendered inside the header exactly as the
 * earlier live shell did (`ui/src/routes/+layout.svelte`): Total RPh first,
 * then one tile per category sorted descending by count, then Last sync /
 * Active / Inactive pinned at the right. One scrollable row at every width.
 *
 * Every value comes from `/api/stats`. Before the first payload lands the
 * tiles show `0`, matching the old shell's pre-hydration state.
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
}

function val(stats: Stats | null, key: keyof Stats): string {
  return stats ? stats[key].toLocaleString() : '0';
}

export default function StatsStrip({ stats, lastSync, freshnessLabel, stale, statusDot }: Props) {
  const sortedCategories = stats
    ? [...CATEGORIES].sort((a, b) => (stats[b] ?? 0) - (stats[a] ?? 0))
    : CATEGORIES;

  const tiles: { label: string; value: string; dot: string }[] = [
    { label: 'Total RPh', value: val(stats, 'total'), dot: '#ef4444' },
  ];
  for (const cat of sortedCategories) {
    const color = CATEGORY_COLORS[cat];
    tiles.push({
      label: cat,
      value: val(stats, cat),
      dot: color === '#111827' ? 'var(--t-ink)' : color,
    });
  }

  return (
    <div
      role="region"
      aria-label="Registry statistics"
      tabIndex={0}
      className="-mx-3 overflow-x-auto border-t px-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[rgba(0,204,102,0.35)] sm:-mx-5 sm:px-5"
      style={{
        borderColor: 'var(--t-border)',
        scrollbarWidth: 'thin',
        scrollbarColor: 'var(--t-border) transparent',
      }}
    >
      <div className="flex w-full min-w-max items-stretch gap-1 py-1.5">
        {tiles.map((tile, i) => (
          <div
            key={tile.label}
            className="flex shrink-0 flex-col justify-center gap-0.5 px-3"
            style={{ borderRight: i < tiles.length - 1 ? '1px solid var(--t-border)' : 'none' }}
          >
            <span
              className="flex items-center gap-1.5 whitespace-nowrap text-[0.7rem] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--t-muted)' }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: tile.dot }}
                aria-hidden="true"
              />
              {tile.label}
            </span>
            <span
              className="text-[1rem] font-bold leading-none tabular-nums"
              style={{ color: 'var(--t-ink)' }}
            >
              {tile.value}
            </span>
          </div>
        ))}

        <div className="ml-auto flex shrink-0 items-center gap-4 pl-4">
          <div className="flex flex-col justify-center gap-0.5">
            <span
              className="flex items-center gap-1.5 whitespace-nowrap text-[0.7rem] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--t-muted)' }}
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: statusDot }}
                aria-hidden="true"
              />
              Last sync
            </span>
            <span
              className="whitespace-nowrap text-[0.7rem] font-medium"
              style={{ color: 'var(--t-ink)' }}
              title={
                stale
                  ? 'The pipeline has not synced for over 3 days; this snapshot may be out of date'
                  : undefined
              }
            >
              {lastSync || '—'}
              {freshnessLabel ? (
                <span className="text-[0.65rem]" style={{ color: 'var(--t-muted)' }}>
                  {' '}
                  · {freshnessLabel}
                </span>
              ) : null}
            </span>
          </div>
          <div className="flex flex-col justify-center gap-0.5">
            <span
              className="whitespace-nowrap text-[0.7rem] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--t-muted)' }}
            >
              Active
            </span>
            <span
              className="whitespace-nowrap text-[0.7rem] font-bold tabular-nums"
              style={{ color: 'var(--t-ink)' }}
            >
              {val(stats, 'active')}
            </span>
          </div>
          <div className="flex flex-col justify-center gap-0.5">
            <span
              className="whitespace-nowrap text-[0.7rem] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--t-muted)' }}
            >
              Inactive
            </span>
            <span
              className="whitespace-nowrap text-[0.7rem] font-bold tabular-nums"
              style={{ color: 'var(--t-ink)' }}
            >
              {val(stats, 'inactive')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
