/**
 * Registry snapshot panel for the Search page. Expanded: a KPI row (Total RPh,
 * Active, Inactive, Last sync) plus the category breakdown. Once a search has
 * results, Registry collapses it into a compact summary bar with a toggle.
 *
 * Every value comes from `/api/stats`; before the first payload lands the
 * tiles show `0`.
 */
import {
  CaretDownIcon,
  CaretUpIcon,
  CheckCircleIcon,
  ClockIcon,
  ShieldWarningIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react';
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
  /** Expanded KPI + category breakdown. */
  expanded?: boolean;
  /** Toggle between the full panel and the compact summary bar. */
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

  if (!expanded) {
    return (
      <section
        aria-label="Registry statistics"
        className="card-flat flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2.5"
      >
        <span className="type-label flex items-center gap-1.5">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: statusDot }}
            aria-hidden="true"
          />
          Registry
        </span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem]">
          <span style={{ color: 'var(--t-muted)' }}>
            <span className="font-bold tabular-nums text-[var(--t-ink)]">{val(stats, 'total')}</span>{' '}
            Total RPh
          </span>
          <span style={{ color: 'var(--t-muted)' }}>
            <span className="font-bold tabular-nums text-[var(--t-ink)]">{val(stats, 'active')}</span>{' '}
            Active
          </span>
          <span className="hidden sm:inline" style={{ color: 'var(--t-muted)' }}>
            <span className="font-bold tabular-nums text-[var(--t-ink)]">{val(stats, 'inactive')}</span>{' '}
            Inactive
          </span>
          {lastSync ? (
            <span className="hidden items-center gap-1 text-[var(--t-muted)] lg:inline-flex">
              <ClockIcon size={13} aria-hidden="true" />
              <span className="tabular-nums">{lastSync}</span>
            </span>
          ) : null}
        </div>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={false}
            className="btn btn-ghost ml-auto min-h-8 px-2.5 text-[0.75rem]"
          >
            Show details
            <CaretDownIcon size={14} aria-hidden="true" />
          </button>
        ) : null}
      </section>
    );
  }

  const tiles = [
    {
      label: 'Total RPh',
      value: val(stats, 'total'),
      detail: 'Registered pharmacists',
      icon: <UsersThreeIcon size={16} aria-hidden="true" />,
      tint: 'rgba(37,99,235,0.12)',
      color: '#2563eb',
    },
    {
      label: 'Active',
      value: val(stats, 'active'),
      detail: 'Currently active',
      icon: <CheckCircleIcon size={16} aria-hidden="true" />,
      tint: 'rgba(0,204,102,0.14)',
      color: '#00cc66',
    },
    {
      label: 'Inactive',
      value: val(stats, 'inactive'),
      detail: 'Not active / expired',
      icon: <ShieldWarningIcon size={16} aria-hidden="true" />,
      tint: 'rgba(239,68,68,0.12)',
      color: '#ef4444',
    },
  ];

  return (
    <section
      aria-label="Registry statistics"
      className="card overflow-hidden"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <div>
          <p className="type-label">Registry snapshot</p>
          <p className="mt-1 text-sm text-[var(--t-muted)]">
            Live counts from the Telangana State Pharmacy Council pharmacist registry.
          </p>
        </div>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={true}
            className="btn btn-ghost ml-auto min-h-8 px-2.5 text-[0.75rem]"
          >
            Collapse
            <CaretUpIcon size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 pt-4 sm:px-5 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-xl border p-3"
            style={{ background: 'var(--t-surface-2)', borderColor: 'var(--t-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="type-label">{tile.label}</span>
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                style={{ background: tile.tint, color: 'var(--t-ink)' }}
              >
                {tile.icon}
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--t-ink)]">
              {tile.value}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[0.7rem] text-[var(--t-muted)]">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: tile.color }}
                aria-hidden="true"
              />
              {tile.detail}
            </div>
          </div>
        ))}

        <div
          className="col-span-2 rounded-xl border p-3 sm:col-span-2 lg:col-span-1"
          style={{ background: 'var(--t-surface-2)', borderColor: 'var(--t-border)' }}
          title={
            stale
              ? 'The pipeline has not synced for over 3 days; this snapshot may be out of date'
              : undefined
          }
        >
          <div className="flex items-center justify-between gap-2">
            <span className="type-label flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: statusDot }}
                aria-hidden="true"
              />
              Last sync
            </span>
            <span
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
              style={{ background: 'var(--t-surface)', color: 'var(--t-ink)' }}
            >
              <ClockIcon size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-[0.8rem] font-semibold leading-snug text-[var(--t-ink)]">
            <span className="tabular-nums">{lastSync || '—'}</span>
          </div>
          <div className="mt-1.5 text-[0.7rem] text-[var(--t-muted)]">
            {freshnessLabel ? freshnessLabel : 'Up to date'}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t px-4 py-3.5 sm:px-5" style={{ borderColor: 'var(--t-border)' }}>
        <span className="type-label mr-1.5">By category</span>
        {sortedCategories.map((cat) => {
          const color = CATEGORY_COLORS[cat];
          const dot = color === '#111827' ? 'var(--t-ink)' : color;
          return (
            <span
              key={cat}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-medium text-[var(--t-ink)]"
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
    </section>
  );
}
