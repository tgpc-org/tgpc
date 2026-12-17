import type { Ctx } from '../http.ts';
import { dispatchBucket } from '../env.ts';
import { listDispatchFiles } from '../lib/dispatchListing.ts';
import { edgeCachedJson } from '../lib/edgeCache.ts';
import { rateLimitedStrict } from '../lib/rateLimitShared.ts';

// Matches the dispatch page's edge-cache TTL: a new dispatch becomes visible
// within five minutes while repeat calls cost zero R2 list calls per PoP.
const LIST_TTL_SECONDS = 300;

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
	if (!bucket) {
		return Response.json([], { headers: { 'Cache-Control': 'public, max-age=60' } });
	}

	try {
		const files = await edgeCachedJson(`${url.origin}/__edge/dispatch-list`, LIST_TTL_SECONDS, () =>
			listDispatchFiles(bucket)
		);
		return Response.json(files, { headers: { 'Cache-Control': 'public, max-age=60' } });
	} catch {
		// A listing failure degrades to an empty list rather than an error.
		return Response.json([], { headers: { 'Cache-Control': 'public, max-age=60' } });
	}
}
