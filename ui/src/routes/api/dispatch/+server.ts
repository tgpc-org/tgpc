import type { RequestHandler } from './$types';
import { dispatchBucket } from '#lib/server/appEnv.js';
import { listDispatchFiles } from '#lib/server/dispatchListing.js';
import { edgeCachedJson } from '#lib/server/edgeCache.js';
import { rateLimitedStrict } from '#lib/server/rateLimitShared.js';

// Matches the dispatch page's edge-cache TTL: a new dispatch becomes visible
// within five minutes while repeat calls cost zero R2 list calls per PoP.
const LIST_TTL_SECONDS = 300;

/**
 * Public dispatch listing as JSON: `[{ name, size? }, …]`.
 *
 * The listing was already public via the server-rendered dispatch page, and
 * the PDFs download without auth, so this exposes nothing new — it exists so
 * frontends that are not SvelteKit pages (the React build) can read the
 * listing from an API instead of scraping HTML. Shares the per-IP budget
 * ('dispatch:') and the edge cache with the page and the download route.
 */
export const GET: RequestHandler = async ({ platform, url, getClientAddress }) => {
	if (await rateLimitedStrict('dispatch:' + getClientAddress(), platform, 60)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '60' }
		});
	}

	const bucket = dispatchBucket(platform);
	if (!bucket) {
		return Response.json([], { headers: { 'Cache-Control': 'public, max-age=60' } });
	}

	try {
		const files = await edgeCachedJson(`${url.origin}/__edge/dispatch-list`, LIST_TTL_SECONDS, () =>
			listDispatchFiles(bucket)
		);
		return Response.json(files, { headers: { 'Cache-Control': 'public, max-age=60' } });
	} catch {
		// Mirror the page: a listing failure degrades to an empty list rather
		// than an error (see routes/dispatch/+page.server.ts).
		return Response.json([], { headers: { 'Cache-Control': 'public, max-age=60' } });
	}
};
