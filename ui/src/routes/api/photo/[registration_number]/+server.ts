import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { edgeCache } from '#lib/server/edgeCache.js';
import { dispatchBucket, envVal } from '#lib/server/appEnv.js';
import { rateLimitedStrict } from '#lib/server/rateLimitShared.js';
import { verifyPhotoToken } from '#lib/server/photoToken.js';

/**
 * Photo proxy backed by the R2 binding (bucket `tgpc`, key `photos/<reg>.webp`).
 *
 * The bucket's public dev URL is never used, so photos are only reachable
 * through this endpoint: it can be rate-limited and cached, and the bucket can
 * be made private in the Cloudflare dashboard without breaking the portal.
 * Cached hits bypass both the throttle and the R2 read.
 */
export const GET: RequestHandler = async (event) => {
	const { platform, url } = event;
	const reg = event.params.registration_number?.toUpperCase().trim();
	if (!reg || !/^[A-Z0-9]+$/.test(reg)) {
		throw error(400, 'Bad registration number');
	}

	const secretKey = envVal(platform, 'SUPABASE_SECRET_KEY') ?? '';
	const sig = url.searchParams.get('sig') ?? '';
	if (!verifyPhotoToken(reg, sig, secretKey)) {
		return new Response('Forbidden', { status: 403 });
	}

	const cache = edgeCache();
	const cacheKey = event.url.origin + event.url.pathname;

	if (cache) {
		const hit = await cache.match(cacheKey);
		if (hit) {
			const response = new Response(hit.body, hit);
			response.headers.set('X-Cache', 'HIT');
			return response;
		}
	}

	// Only throttle on a cache miss (a real R2 read). Cached views are free.
	// 30/min is plenty for in-person guidance; 120/hour stops a token-harvesting
	// bot from walking the whole registry one photo at a time. Distinct key
	// prefixes keep the two fixed windows in separate local/shared buckets.
	const ip = event.getClientAddress();
	if (await rateLimitedStrict('photo-hour:' + ip, platform, 120, 3_600_000)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '3600' }
		});
	}
	if (await rateLimitedStrict('photo:' + ip, platform, 30)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '60' }
		});
	}

	const bucket = dispatchBucket(platform);
	if (!bucket) {
		throw error(503, 'Photo store unavailable');
	}

	let obj;
	try {
		obj = await bucket.get(`photos/${reg}.webp`);
	} catch {
		throw error(502, 'Photo fetch failed');
	}
	if (!obj) {
		throw error(404, 'Photo not found');
	}

	const body = await obj.arrayBuffer();
	const response = new Response(body, {
		status: 200,
		headers: {
			'Content-Type': 'image/webp',
			'Cache-Control': 'public, max-age=0, s-maxage=86400',
			'X-Content-Type-Options': 'nosniff'
		}
	});

	if (cache) {
		response.headers.set('X-Cache', 'MISS');
		try {
			await cache.put(cacheKey, response.clone());
		} catch {
			// Caching is best-effort.
		}
	}

	return response;
};
