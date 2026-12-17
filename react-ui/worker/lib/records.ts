/**
 * Server-side single-record reader (service key, PostgREST).
 *
 * `/api/record` delegates to this so the row query and outcome mapping live in
 * one place (`shared/recordQuery.ts`). It reads with the service key in-process
 * rather than rounding through its own HTTP API: a relative URL in a Worker's
 * global `fetch` throws, and a second request would consume the same per-IP
 * budget twice.
 *
 * The route keeps its own rate limit for public callers; this module never
 * throttles.
 */
import type { Env } from '../env.ts';
import { envVal } from '../env.ts';
import { normalizeReg } from './contacts.ts';
import { firstRecord, recordQueryUrl } from './shared/recordQuery.ts';
import { toPublicRecord } from './db/records.ts';
import type { PharmacistRecord } from './shared/types.ts';

export type RecordLookup =
	| { kind: 'ok'; record: PharmacistRecord }
	/** Missing or malformed registration number. */
	| { kind: 'invalid' }
	| { kind: 'not-found' }
	/** Supabase credentials are not configured for this deployment. */
	| { kind: 'unconfigured' }
	/** Supabase answered 4xx/5xx, timed out, or returned a non-row body. */
	| { kind: 'upstream' };

/** Read one record by registration number with the service key. */
export async function lookupRecord(
	env: Env,
	rawReg: unknown
): Promise<RecordLookup> {
	const reg = normalizeReg(rawReg);
	if (!reg) return { kind: 'invalid' };

	const supabaseUrl = envVal(env, 'SUPABASE_URL');
	const serviceKey = envVal(env, 'SUPABASE_SECRET_KEY');
	if (!supabaseUrl || !serviceKey) return { kind: 'unconfigured' };

	try {
		const response = await fetch(recordQueryUrl(supabaseUrl, reg), {
			headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
		});
		if (!response.ok) return { kind: 'upstream' };
		const row = firstRecord(await response.json());
		if (!row) return { kind: 'not-found' };
		const record = toPublicRecord(row);
		// A row exists but violates the contract: that is upstream drift, not
		// "this registration number does not exist".
		if (!record) return { kind: 'upstream' };
		return { kind: 'ok', record };
	} catch {
		return { kind: 'upstream' };
	}
}
