/**
 * Registry snapshot panel for the Search page: a featured total counter, active
 * / inactive / last-sync metric cards, and a proportional category bar with
 * clickable legend. Registry collapses it into a compact summary bar once a
 * query has results.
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
import { CATEGORIES, type Category, type Stats } from '../lib/types';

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
  /** Click a category in the breakdown to browse that category. */
  onSelectCategory?: (category: Category) => void;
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
  onSelectCategory,
}: Props) {
  const sortedCategories = stats
    ? [...CATEGORIES].sort((a, b) => (stats[b] ?? 0) - (stats[a] ?? 0))
    : CATEGORIES;
  const total = stats?.total ?? 0;
  const active = stats?.active ?? 0;
  const inactive = stats?.inactive ?? 0;
  const activePct = total > 0 ? Math.min(100, Math.round((active / total) * 100)) : 0;
  const inactivePct = total > 0 ? Math.min(100, Math.round((inactive / total) * 100)) : 0;
  const catTotal = CATEGORIES.reduce((sum, c) => sum + (stats?.[c] ?? 0), 0) || 1;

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
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem] text-[var(--t-muted)]">
          <span>
            <span className="font-semibold tabular-nums text-[var(--t-ink)]">{val(stats, 'total')}</span> Total RPh
          </span>
          <span>
            <span className="font-semibold tabular-nums text-[var(--t-ink)]">{val(stats, 'active')}</span> Active
          </span>
          <span className="hidden sm:inline">
            <span className="font-semibold tabular-nums text-[var(--t-ink)]">{val(stats, 'inactive')}</span> Inactive
          </span>
          {lastSync ? (
            <span className="hidden items-center gap-1.5 lg:inline-flex">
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
            className="btn btn-ghost ml-auto min-h-8 px-2.5 text-xs"
          >
            Show details
            <CaretDownIcon size={14} aria-hidden="true" />
          </button>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-label="Registry statistics" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="type-label">Registry overview</p>
          <p className="mt-0.5 text-[0.8rem] text-[var(--t-muted)]">
            Live counts from the Telangana State Pharmacy Council pharmacist registry.
          </p>
        </div>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={true}
            className="btn btn-ghost ml-auto min-h-8 px-2.5 text-xs"
          >
            Collapse
            <CaretUpIcon size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Featured total */}
        <div
          className="relative col-span-2 overflow-hidden rounded-2xl p-5 text-white shadow-lg lg:col-span-1"
          style={{
            background: 'linear-gradient(145deg, #0f172a 0%, #1e293b 100%)',
            border: '1px solid var(--t-border-soft)',
          }}
        >
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-40 blur-2xl"
            style={{ background: 'radial-gradient(circle, #34d399 0%, transparent 70%)' }}
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between">
            <span className="text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-slate-300">
              Total RPh
            </span>
            <span
              className="grid h-8 w-8 place-items-center rounded-lg"
              style={{ background: 'rgba(255,255,255,0.1)', color: '#ffffff' }}
            >
              <UsersThreeIcon size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="relative mt-4 text-[2.1rem] font-bold leading-none tracking-tight tabular-nums sm:text-[2.4rem]">
            {val(stats, 'total')}
          </div>
          <div className="relative mt-2 flex items-center gap-1.5 text-xs text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: '#34d399' }} aria-hidden="true" />
            Registered pharmacists
          </div>
        </div>

        {/* Active */}
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="type-label">Active</span>
            <span
              className="grid h-8 w-8 place-items-center rounded-lg"
              style={{ background: 'var(--t-primary-soft)', color: 'var(--t-primary)' }}
            >
              <CheckCircleIcon size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--t-ink)]">
            {val(stats, 'active')}
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--t-surface)' }}>
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${activePct}%`, background: 'var(--t-primary)' }}
            />
          </div>
          <div className="mt-1.5 text-[0.7rem] text-[var(--t-muted)]">{activePct}% of total</div>
        </div>

        {/* Inactive */}
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="type-label">Inactive</span>
            <span
              className="grid h-8 w-8 place-items-center rounded-lg"
              style={{ background: 'var(--t-danger-soft)', color: 'var(--t-danger)' }}
            >
              <ShieldWarningIcon size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold leading-none tracking-tight tabular-nums text-[var(--t-ink)]">
            {val(stats, 'inactive')}
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--t-surface)' }}>
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${inactivePct}%`, background: 'var(--t-danger)' }}
            />
          </div>
          <div className="mt-1.5 text-[0.7rem] text-[var(--t-muted)]">{inactivePct}% of total</div>
        </div>

        {/* Last sync */}
        <div
          className="card col-span-2 p-4 lg:col-span-1"
          title={
            stale
              ? 'The pipeline has not synced for over 3 days; this snapshot may be out of date'
              : undefined
          }
        >
          <div className="flex items-center justify-between">
            <span className="type-label flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: statusDot }}
                aria-hidden="true"
              />
              Last sync
            </span>
            <span
              className="grid h-8 w-8 place-items-center rounded-lg"
              style={{ background: 'var(--t-surface)', color: 'var(--t-ink-soft)' }}
            >
              <ClockIcon size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 text-[0.95rem] font-semibold leading-snug text-[var(--t-ink)]">
            <span className="tabular-nums">{lastSync || '—'}</span>
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.7rem] font-medium"
            style={{ background: 'var(--t-surface)', color: 'var(--t-ink-soft)' }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: statusDot }}
              aria-hidden="true"
            />
            {freshnessLabel ? freshnessLabel : 'Up to date'}
          </div>
        </div>
      </div>

      {/* Category breakdown */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="type-label">By category</span>
            <span className="text-[0.7rem] text-[var(--t-muted)]">· select a category to browse</span>
          </div>
          <span className="text-[0.7rem] tabular-nums text-[var(--t-muted)]">
            {stats ? catTotal.toLocaleString() : '0'} classified
          </span>
        </div>

        <div
          className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full"
          style={{ background: 'var(--t-surface)' }}
          role="presentation"
        >
          {sortedCategories.map((cat) => {
            const count = stats?.[cat] ?? 0;
            const pct = (count / catTotal) * 100;
            if (pct <= 0) return null;
            return (
              <span
                key={cat}
                title={`${cat}: ${count.toLocaleString()}`}
                style={{ width: `${pct}%`, background: CATEGORY_COLORS[cat] }}
              />
            );
          })}
        </div>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {sortedCategories.map((cat) => {
            const color = CATEGORY_COLORS[cat];
            const count = val(stats, cat);
            const inner = (
              <>
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: color }}
                  aria-hidden="true"
                />
                <span className="font-medium">{cat}</span>
                <span className="tabular-nums font-semibold text-[var(--t-ink)]">{count}</span>
              </>
            );
            return onSelectCategory ? (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.75rem] text-[var(--t-ink-soft)] transition-colors hover:bg-[var(--t-surface)]"
                style={{ borderColor: 'var(--t-border)', background: 'var(--t-card)' }}
                aria-label={`Browse ${cat} pharmacists (${count})`}
              >
                {inner}
              </button>
            ) : (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.75rem] text-[var(--t-ink-soft)]"
                style={{ borderColor: 'var(--t-border)', background: 'var(--t-card)' }}
              >
                {inner}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
