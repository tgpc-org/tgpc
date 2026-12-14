import type { ReactNode } from 'react';
import { Badge } from '@cloudflare/kumo';
import {
  FRESHNESS_LABEL,
  freshnessFromHours,
  type FreshnessState,
} from '../lib/freshness';
import type { StatsResponse } from '../lib/api';
import { TOTAL_CONTACTS, TOTAL_REGISTRATIONS } from '../data/records';

function Cell({
  label,
  index,
  children,
}: {
  label: string;
  index: number;
  children: ReactNode;
}) {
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

export default function StatsStrip({ hours, stats }: { hours: number; stats?: StatsResponse | null }) {
  const snap = freshnessFromHours(hours);
  const badge = BADGE[snap.state];
  // The mock /api/stats total drives the Registrations cell when present;
  // the strip stays 2×2 on mobile / 4-across on desktop (no extra cell).
  const registrations = stats?.total_records ?? TOTAL_REGISTRATIONS;

  return (
    <section
      aria-label="Registry snapshot"
      className="grid grid-cols-2 border-b border-kumo-hairline bg-kumo-base md:grid-cols-4"
    >
      <Cell label="Registrations" index={0}>
        {registrations.toLocaleString('en-IN')}
      </Cell>
      <Cell label="Contact records" index={1}>
        {TOTAL_CONTACTS.toLocaleString('en-IN')}
      </Cell>
      <Cell label="Last sync" index={2}>
        {snap.label || 'just now'}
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
