/**
 * Registry snapshot strip: real counts from `/api/stats` plus sync freshness.
 *
 * Every value here comes from the API. When the stat payload is unavailable the
 * cells show an em dash rather than a plausible-looking number — a fake count
 * on a registry is worse than no count.
 */
import type { ReactNode } from 'react';
import { Badge } from '@cloudflare/kumo';
import { FRESHNESS_LABEL, freshnessFromHours, type FreshnessState } from '../lib/freshness';
import type { Stats } from '../lib/types';

function Cell({ label, index, children }: { label: string; index: number; children: ReactNode }) {
  return (
    <div
      className={
        'border-r border-kumo-hairline px-4 py-3 last:border-r-0 ' +
        (index >= 2 ? 'border-t md:border-t-0' : '')
      }
    >
      <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-kumo-subtle">
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5 text-[20px] font-medium leading-6 tracking-tight tabular-nums text-kumo-strong">
        {children}
      </div>
    </div>
  );
}

const BADGE: Record<FreshnessState, { variant: 'success' | 'neutral' | 'error'; label: string }> = {
  fresh: { variant: 'success', label: 'Fresh' },
  aging: { variant: 'neutral', label: FRESHNESS_LABEL.aging },
  stale: { variant: 'error', label: FRESHNESS_LABEL.stale },
  unknown: { variant: 'neutral', label: 'Unknown' },
};

const EM_DASH = '—';

function count(value: number | undefined): string {
  return typeof value === 'number' ? value.toLocaleString('en-IN') : EM_DASH;
}

export default function StatsStrip({ hours, stats }: { hours: number | null; stats: Stats | null }) {
  const snap = freshnessFromHours(hours);
  const badge = BADGE[snap.state];

  return (
    <section
      aria-label="Registry snapshot"
      className="grid grid-cols-2 border-b border-kumo-hairline bg-kumo-base md:grid-cols-4"
    >
      <Cell label="Total RPh" index={0}>
        {count(stats?.total)}
      </Cell>
      <Cell label="Active" index={1}>
        {count(stats?.active)}
      </Cell>
      <Cell label="Last sync" index={2}>
        <span className="text-[15px]">{snap.label || 'just now'}</span>
      </Cell>
      <Cell label="Snapshot" index={3}>
        <span className="text-[13px] font-normal">
          <Badge variant={badge.variant} appearance="dot">
            {badge.label}
          </Badge>
        </span>
      </Cell>
    </section>
  );
}
