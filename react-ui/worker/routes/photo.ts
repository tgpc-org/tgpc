import type { Ctx } from '../http.ts';
import { edgeCache } from '../lib/edgeCache.ts';
import { dispatchBucket, envVal } from '../env.ts';
import { rateLimitedStrict } from '../lib/rateLimitShared.ts';
import { verifyPhotoToken } from '../lib/photoToken.ts';

/**
 * Photo proxy backed by the R2 binding (bucket `tgpc`, key `photos/<reg>.webp`).
 *
 * The bucket's public dev URL is never used, so photos are only reachable
 * through this endpoint: it can be rate-limited and cached, and the bucket can
 * be made private in the Cloudflare dashboard without breaking the portal.
 * Cached hits bypass both the throttle and the R2 read.
 */
export async function GET({ env, url, ip, params }: Ctx): Promise<Response> {
	const reg = params.registration_number?.toUpperCase().trim();
	if (!reg || !/^[A-Z0-9]+$/.test(reg)) {
		return new Response('Bad registration number', { status: 400 });
	}

	const secretKey = envVal(env, 'SUPABASE_SECRET_KEY');
	if (!secretKey) {
		return new Response('Not configured', { status: 500 });
	}
	const sig = url.searchParams.get('sig') ?? '';
	if (!verifyPhotoToken(reg, sig, secretKey)) {
		return new Response('Forbidden', { status: 403 });
	}

	const cache = edgeCache();
	const cacheKey = url.origin + url.pathname;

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
	if (await rateLimitedStrict('photo-hour:' + ip, env, 120, 3_600_000)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '3600' }
		});
	}
	if (await rateLimitedStrict('photo:' + ip, env, 30)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '60' }
		});
	}

	const bucket = dispatchBucket(env);
	if (!bucket) {
		return new Response('Photo store unavailable', { status: 503 });
	}

	let obj;
	try {
		obj = await bucket.get(`photos/${reg}.webp`);
	} catch {
		return new Response('Photo fetch failed', { status: 502 });
	}
	if (!obj) {
		return new Response('Photo not found', { status: 404 });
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
}
