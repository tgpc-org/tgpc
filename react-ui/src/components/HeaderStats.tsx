/**
 * Always-visible registry stats module anchored in the top-right of the header.
 * Styled as a compact dashboard card: a status pill, prominent total, tinted
 * active/inactive chips, a last-sync chip (with an exact-time tooltip), a
 * proportional category bar and clickable category chips. On mobile the same
 * data renders as small stat tiles in two tight rows so every number stays
 * visible.
 */
import type { ReactNode } from 'react';
import {
  CheckCircleIcon,
  ClockIcon,
  ShieldWarningIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react';
import { CATEGORY_COLORS } from '../lib/colors';
import { formatIstTimestamp } from '../lib/dates';
import { syncAgeLabel } from '../lib/freshness';
import { Link } from '../lib/router';
import type { RegistrySnapshot } from '../lib/useStats';
import { CATEGORIES, type Category, type Stats } from '../lib/types';
import { Badge } from './ui/Badge';
import { Card } from './ui/Card';
import { Pill } from './ui/Pill';
import { Tooltip } from './ui/Tooltip';

function fmt(stats: Stats | null, key: keyof Stats): string {
  return stats ? stats[key].toLocaleString('en-IN') : '—';
}

function statusLabel(snapshot: RegistrySnapshot): string {
  if (snapshot.status === 'Busy' && !snapshot.stats) return 'Loading';
  return snapshot.status === 'Live' ? 'Live' : 'Offline';
}

function CategoryChip({
  cat,
  count,
  interactive,
}: {
  cat: Category;
  count: string;
  interactive: boolean;
}) {
  const content = (
    <>
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: CATEGORY_COLORS[cat] }}
        aria-hidden="true"
      />
      <span className="font-medium">{cat}</span>
      <span className="font-semibold tabular-nums text-[var(--t-ink)]">{count}</span>
    </>
  );

  if (!interactive) {
    return (
      <Badge
        variant="outline"
        size="xs"
        className="text-[var(--t-muted)]"
        title={`${cat}: ${count}`}
      >
        {content}
      </Badge>
    );
  }

  return (
    <Badge
      asChild
      variant="outline"
      size="xs"
      className="text-[var(--t-muted)] no-underline transition-all duration-150 hover:-translate-y-px hover:bg-[var(--t-surface)] hover:shadow-xs"
    >
      <Link
        href={`/?cat=${encodeURIComponent(cat)}`}
        title={`Browse ${cat} pharmacists (${count})`}
        aria-label={`Browse ${cat} pharmacists (${count})`}
      >
        {content}
      </Link>
    </Badge>
  );
}

function MobileCategoryTile({
  cat,
  count,
  interactive,
}: {
  cat: Category;
  count: string;
  interactive: boolean;
}) {
  const content = (
    <>
      <span className="flex max-w-full items-center gap-0.5 whitespace-nowrap text-[0.5rem] font-semibold leading-none tracking-tight text-[var(--t-muted)] sm:text-[0.56rem]">
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: CATEGORY_COLORS[cat] }}
          aria-hidden="true"
        />
        {cat}
      </span>
      <span className="font-display text-[0.64rem] font-bold leading-none tabular-nums text-[var(--t-ink)] sm:text-[0.7rem]">
        {count}
      </span>
    </>
  );
  const className =
    'flex min-w-0 flex-col items-center gap-0.5 rounded-lg border px-0.5 py-1 sm:px-1';
  const style = { background: 'var(--t-card)', borderColor: 'var(--t-border)' };

  if (!interactive) {
    return (
      <div className={className} style={style} title={`${cat}: ${count}`}>
        {content}
      </div>
    );
  }

  return (
    <Link
      href={`/?cat=${encodeURIComponent(cat)}`}
      title={`Browse ${cat} pharmacists (${count})`}
      aria-label={`Browse ${cat} pharmacists (${count})`}
      className={`${className} no-underline transition-colors hover:bg-[var(--t-surface)]`}
      style={style}
    >
      {content}
    </Link>
  );
}

function MobileTile({
  label,
  value,
  tone = 'ink',
  icon,
  dot,
  title,
}: {
  label: string;
  value: string;
  tone?: 'ink' | 'primary' | 'danger';
  icon?: ReactNode;
  dot?: string;
  title?: string;
}) {
  const colour =
    tone === 'primary' ? 'var(--t-primary)' : tone === 'danger' ? 'var(--t-danger)' : 'var(--t-ink)';
  return (
    <span
      className="flex min-w-0 flex-col items-end gap-0.5 rounded-lg border px-1 py-1 sm:px-1.5"
      style={{ background: 'var(--t-card)', borderColor: 'var(--t-border)' }}
      title={title}
    >
      <span className="flex max-w-full items-center gap-1 whitespace-nowrap text-[0.5rem] font-semibold uppercase leading-none tracking-[0.03em] text-[var(--t-muted)] sm:text-[0.56rem]">
        {icon}
        {dot ? (
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: dot }}
            aria-hidden="true"
          />
        ) : null}
        {label}
      </span>
      <span
        className="max-w-full truncate font-display text-[0.68rem] font-bold leading-none tabular-nums sm:text-[0.78rem]"
        style={{ color: colour }}
      >
        {value}
      </span>
    </span>
  );
}

export default function HeaderStats({
  snapshot,
  interactive = false,
}: {
  snapshot: RegistrySnapshot;
  interactive?: boolean;
}) {
  const { stats, lastSyncIso, freshness } = snapshot;
  const state = statusLabel(snapshot);
  const stale = freshness.state === 'stale' || snapshot.status === 'Offline';
  const loading = snapshot.status === 'Busy' && !snapshot.stats;
  const tone = loading ? 'loading' : stale ? 'danger' : 'live';
  const statusDot = loading ? 'var(--t-muted)' : stale ? 'var(--t-danger)' : 'var(--t-primary)';

  const total = fmt(stats, 'total');
  const active = fmt(stats, 'active');
  const inactive = fmt(stats, 'inactive');
  const syncAge = lastSyncIso
    ? syncAgeLabel(freshness.state === 'unknown' ? null : freshness.hours) || 'just now'
    : '—';
  const lastSync = lastSyncIso ? formatIstTimestamp(lastSyncIso) : '';
  const syncTitle = lastSync ? `Last sync: ${lastSync}` : 'Waiting for registry sync';

  const catTotal = CATEGORIES.reduce((sum, c) => sum + (stats?.[c] ?? 0), 0);

  return (
    <Card
      role="group"
      aria-label="Registry statistics"
      tone="gradient"
      className="relative w-full min-w-0 overflow-hidden p-1.5 sm:ml-auto sm:w-[380px] lg:w-auto"
    >
      {/* ── Desktop / tablet: two compact lines ─────────────────────────── */}
      <div className="hidden flex-col gap-1 lg:flex">
        <div className="flex items-center justify-end gap-1.5">
          <Pill tone={tone} title={syncTitle}>
            {state}
          </Pill>

          <Badge variant="surface" shape="rounded" size="none" className="gap-1.5 px-2 py-0.5">
            <UsersThreeIcon size={13} className="text-[var(--t-muted)]" aria-hidden="true" />
            <span className="text-[0.58rem] font-bold uppercase tracking-[0.08em] text-[var(--t-muted)]">
              Total RPh
            </span>
            <span className="font-display text-[1.02rem] font-bold leading-none tabular-nums text-[var(--t-ink)]">
              {total}
            </span>
          </Badge>

          <Badge variant="primary" shape="rounded" size="sm">
            <CheckCircleIcon size={12} style={{ color: 'var(--t-primary)' }} aria-hidden="true" />
            <span className="font-display text-[0.82rem] font-bold tabular-nums text-[var(--t-ink)]">
              {active}
            </span>
            <span className="font-medium text-[var(--t-muted)]">Active</span>
          </Badge>

          <Badge variant="danger" shape="rounded" size="sm">
            <ShieldWarningIcon size={12} style={{ color: 'var(--t-danger)' }} aria-hidden="true" />
            <span className="font-display text-[0.82rem] font-bold tabular-nums text-[var(--t-ink)]">
              {inactive}
            </span>
            <span className="font-medium text-[var(--t-muted)]">Inactive</span>
          </Badge>

          <Tooltip content={syncTitle}>
            <span tabIndex={0} className="inline-flex rounded-lg">
              <Badge variant={stale ? 'danger' : 'surface'} shape="rounded" size="sm">
                <ClockIcon
                  size={12}
                  style={{ color: stale ? 'var(--t-danger)' : 'var(--t-muted)' }}
                  aria-hidden="true"
                />
                <span className="font-medium text-[var(--t-muted)]">Synced</span>
                <span className="font-semibold tabular-nums text-[var(--t-ink)]">{syncAge}</span>
              </Badge>
            </span>
          </Tooltip>
        </div>

        <div
          className="flex h-1 w-full gap-px overflow-hidden rounded-full"
          style={{ background: 'var(--t-surface)' }}
          aria-hidden="true"
        >
          {catTotal > 0
            ? CATEGORIES.map((cat) => {
                const count = stats?.[cat] ?? 0;
                if (count <= 0) return null;
                return (
                  <span
                    key={cat}
                    style={{
                      width: `${(count / catTotal) * 100}%`,
                      background: CATEGORY_COLORS[cat],
                    }}
                  />
                );
              })
            : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1" aria-label="Category counts">
          <span className="type-label mr-0.5 hidden text-[0.54rem] lg:inline">By category</span>
          {CATEGORIES.map((cat) => (
            <CategoryChip key={cat} cat={cat} count={fmt(stats, cat)} interactive={interactive} />
          ))}
        </div>
      </div>

      {/* ── Mobile: two tight tile rows ─────────────────────────────────── */}
      <div className="flex flex-col gap-1 lg:hidden">
        <div className="grid grid-cols-4 gap-0.5 sm:gap-1">
          <MobileTile
            label="Total RPh"
            value={total}
            dot={statusDot}
            title={`Status: ${state}${lastSync ? ` · Last sync: ${lastSync}` : ''}`}
          />
          <MobileTile label="Active" value={active} tone="primary" />
          <MobileTile label="Inactive" value={inactive} tone="danger" />
          <MobileTile label="Synced" value={syncAge} title={syncTitle} />
        </div>
        <div className="grid grid-cols-6 gap-0.5 sm:gap-1" aria-label="Category counts">
          {CATEGORIES.map((cat) => (
            <MobileCategoryTile
              key={cat}
              cat={cat}
              count={fmt(stats, cat)}
              interactive={interactive}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}
