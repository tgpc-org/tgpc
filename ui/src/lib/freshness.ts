/**
 * How old the registry snapshot is.
 *
 * `metadata.last_sync` is written by the pipeline several times a day. When a
 * run fails silently the site keeps answering from the last good snapshot and
 * nothing on screen says so — this module turns the timestamp into a small,
 * honest age label the shell can show.
 *
 * Thresholds are deliberately generous: the pipeline is scheduled, a missed
 * slot is normal, and only a sustained gap is worth flagging.
 *
 * Pure module (no `$app`, no fetch), so `node --test` can import it.
 */

/** Below this, the site is simply current — no label is shown. */
export const AGING_HOURS = 36;
/** At or above this, the snapshot is flagged as stale. */
export const STALE_HOURS = 72;

export type FreshnessState = 'unknown' | 'fresh' | 'aging' | 'stale';

export interface Freshness {
	state: FreshnessState;
	/** Whole hours since the sync, clamped to 0 for clock skew. */
	hours: number;
	/** Compact suffix for the header ("41h ago", "5d ago"); empty when fresh. */
	label: string;
}

function agoLabel(hours: number): string {
	if (hours < 1) return 'just now';
	if (hours < 48) return `${Math.floor(hours)}h ago`;
	return `${Math.floor(hours / 24)}d ago`;
}

/**
 * Classify an ISO timestamp.
 *
 * `unknown` for a missing or unparseable value: the shell then shows nothing
 * rather than claiming freshness it cannot prove.
 */
export function dataFreshness(iso: string | null | undefined, now = Date.now()): Freshness {
	const time = iso ? Date.parse(iso) : Number.NaN;
	if (Number.isNaN(time)) return { state: 'unknown', hours: 0, label: '' };

	const hours = Math.max(0, (now - time) / 3_600_000);
	const state: FreshnessState =
		hours >= STALE_HOURS ? 'stale' : hours >= AGING_HOURS ? 'aging' : 'fresh';

	return {
		state,
		hours: Math.round(hours * 10) / 10,
		label: state === 'fresh' ? '' : agoLabel(hours)
	};
}
