/**
 * Snapshot freshness — mirrors the production module in ../../ui/src/lib/freshness.ts
 * (fresh < 36h, aging >= 36h, stale >= 72h). The prototype only ever knows an
 * hour count, so this variant takes hours instead of an ISO timestamp.
 */
export type FreshnessState = 'unknown' | 'fresh' | 'aging' | 'stale';

/** Below this, the snapshot is simply current. */
export const AGING_HOURS = 36;
/** At or above this, the snapshot is flagged as stale. */
export const STALE_HOURS = 72;

export interface Freshness {
  state: FreshnessState;
  hours: number;
  /** Compact suffix for the header ("41h ago", "3d ago"); empty when fresh. */
  label: string;
}

function agoLabel(hours: number): string {
  if (hours < 1) return 'just now';
  if (hours < 48) return `${Math.floor(hours)}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function freshnessFromHours(hours: number | null): Freshness {
  if (hours === null || !Number.isFinite(hours)) {
    return { state: 'unknown', hours: 0, label: '' };
  }
  const state: FreshnessState =
    hours >= STALE_HOURS ? 'stale' : hours >= AGING_HOURS ? 'aging' : 'fresh';

  return { state, hours, label: state === 'fresh' ? '' : agoLabel(hours) };
}

export const FRESHNESS_LABEL: Record<FreshnessState, string> = {
  fresh: 'Fresh',
  aging: 'Aging',
  stale: 'Stale',
  unknown: 'Unknown',
};
