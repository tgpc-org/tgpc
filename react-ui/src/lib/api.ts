/** Mock `/api/stats` for the prototype — mirrors the shape of the real
 *  `ui/src/routes/api/stats/+server.ts` response closely enough that the
 *  registry strip can treat it as a drop-in data source, without touching
 *  the SvelteKit backend. No real network calls are made.
 */

export interface StatsResponse {
  state: 'fresh' | 'aging' | 'stale' | 'offline';
  hours: number;
  total_records: number;
  new_records: number;
  modified_records: number;
  removed_records: number;
}

/** Deterministic cycle so "Refresh stats" visibly changes freshness and the
 *  registration total: fresh (2h) → aging (40h) → stale (78h) → fresh … */
const CYCLE: StatsResponse[] = [
  { state: 'fresh', hours: 2, total_records: 92166, new_records: 0, modified_records: 0, removed_records: 0 },
  { state: 'aging', hours: 40, total_records: 92171, new_records: 5, modified_records: 0, removed_records: 0 },
  { state: 'stale', hours: 78, total_records: 92173, new_records: 2, modified_records: 0, removed_records: 0 },
];

export async function fetchStats(round = 0): Promise<StatsResponse> {
  // Simulate network latency.
  await new Promise((resolve) => setTimeout(resolve, 300));
  return CYCLE[Math.abs(round) % CYCLE.length];
}
