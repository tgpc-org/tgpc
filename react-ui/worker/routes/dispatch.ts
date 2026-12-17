import type { Ctx } from '../http.ts';
import { dispatchBucket } from '../env.ts';
import { listDispatchFiles } from '../lib/dispatchListing.ts';
import { edgeCachedJson, edgePutJson, edgeReadJson } from '../lib/edgeCache.ts';
import { rateLimitedStrict } from '../lib/rateLimitShared.ts';

// Matches the dispatch page's edge-cache TTL: a new dispatch becomes visible
// within five minutes while repeat calls cost zero R2 list calls per PoP.
const LIST_TTL_SECONDS = 300;
// The last successful listing lives far longer than the fresh window, so a
// later listing failure can answer with it (marked stale) instead of telling
// the page there are no dispatch files.
const LAST_KNOWN_TTL_SECONDS = 7 * 24 * 60 * 60;

interface ListedFile {
	name: string;
	size?: number;
}

/**
 * Public dispatch listing as JSON: `[{ name, size? }, …]`.
 *
 * The listing was already public via the dispatch page, and the PDFs download
 * without auth, so this exposes nothing new — it exists so the React frontend
 * can read the listing from an API instead of scraping HTML. Shares the per-IP
 * budget ('dispatch:') and the edge cache with the download route.
 */
export async function GET({ env, url, ip }: Ctx): Promise<Response> {
	if (await rateLimitedStrict('dispatch:' + ip, env, 60)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '60' }
		});
	}

	const bucket = dispatchBucket(env);
	const freshKey = `${url.origin}/__edge/dispatch-list`;
	const lastKnownKey = `${url.origin}/__edge/dispatch-list-last-known`;

	if (bucket) {
		try {
			const files = await edgeCachedJson(freshKey, LIST_TTL_SECONDS, async () => {
				const rows = await listDispatchFiles(bucket);
				// Only a fresh list (cache miss) reaches here: refresh the
				// last-known snapshot whenever the walk succeeds.
				await edgePutJson(lastKnownKey, LAST_KNOWN_TTL_SECONDS, rows);
				return rows;
			});
			return Response.json(files, { headers: { 'Cache-Control': 'public, max-age=60' } });
		} catch {
			// Fall through to the last-known listing.
		}
	}

	const lastKnown = await edgeReadJson<ListedFile[]>(lastKnownKey);
	if (Array.isArray(lastKnown)) {
		// Never cache stale data as fresh: the next request retries the bucket.
		return Response.json(
			lastKnown.map((row) => ({ ...row, stale: true })),
			{ headers: { 'Cache-Control': 'no-store' } }
		);
	}

	// No last-known listing to serve: say unavailable, never "no files".
	return Response.json(
		{ error: 'Dispatch listing unavailable' },
		{ status: bucket ? 502 : 503, headers: { 'Cache-Control': 'no-store' } }
	);
}
