/**
 * Workers Cache API access (`caches.default`), used by `/api/stats`.
 *
 * Available on `*.pages.dev` (per data centre, no tiered replication) and in
 * `wrangler pages dev`; absent under plain Node, where every helper degrades
 * to a pass-through. Responses with `Set-Cookie` are never stored (the runtime
 * refuses them), which is the behaviour we want for anything session-shaped.
 */

/** `caches.default`, or null when the runtime has no Cache API. */
export function edgeCache(): Cache | null {
	const store = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
	return store?.default ?? null;
}

/**
 * Serve `key` from the edge cache, building and storing it on a miss.
 *
 * `maxAgeSeconds` is the Cache API TTL (`s-maxage`), not the browser's: the
 * response also tells browsers to revalidate (`max-age=0`) so a deploy is
 * picked up immediately. `X-Cache: HIT|MISS` reports which path served the
 * request, which is also how deploys are verified.
 */
export async function edgeCached(
	key: string,
	maxAgeSeconds: number,
	build: () => Promise<Response>
): Promise<Response> {
	const cache = edgeCache();

	if (cache) {
		const hit = await cache.match(key);
		if (hit) {
			const response = new Response(hit.body, hit);
			response.headers.set('X-Cache', 'HIT');
			return response;
		}
	}

	const response = await build();

	if (cache && response.status === 200) {
		response.headers.set('Cache-Control', `public, max-age=0, s-maxage=${maxAgeSeconds}`);
		response.headers.set('X-Cache', 'MISS');
		try {
			// Await rather than waitUntil: the execution context is not threaded
			// through this helper, and a failed put must never fail the request.
			await cache.put(key, response.clone());
		} catch {
			// Caching is best-effort; a failed put must never fail the request.
		}
	}

	return response;
}

/** Envelope so freshness is decided here, not by the runtime's cache rules. */
interface CachedValue<T> {
	at: number;
	value: T;
}

/**
 * Cache a JSON-shaped value at the edge (`caches.default`).
 *
 * Used where the expensive part is the work behind the value (an R2 bucket
 * listing, a subrequest) rather than the HTTP response itself. The entry
 * carries its own timestamp, so expiry is enforced by this helper even if the
 * runtime chooses to hand back an expired response.
 *
 * A failed `put` is ignored: caching is best-effort, never a reason to fail a
 * request. `build()` errors propagate — callers decide how to degrade.
 */
export async function edgeCachedJson<T>(
	key: string,
	maxAgeSeconds: number,
	build: () => Promise<T>,
	now: () => number = Date.now
): Promise<T> {
	const cache = edgeCache();

	if (cache) {
		try {
			const hit = await cache.match(key);
			if (hit) {
				const cached = (await hit.json()) as CachedValue<T>;
				if (typeof cached?.at === 'number' && now() - cached.at < maxAgeSeconds * 1000) {
					return cached.value;
				}
			}
		} catch {
			// Unreadable entry: fall through and rebuild.
		}
	}

	const value = await build();

	if (cache) {
		try {
			const body: CachedValue<T> = { at: now(), value };
			await cache.put(
				key,
				new Response(JSON.stringify(body), {
					headers: {
						'Content-Type': 'application/json',
						'Cache-Control': `public, max-age=0, s-maxage=${maxAgeSeconds}`
					}
				})
			);
		} catch {
			// Best-effort only.
		}
	}

	return value;
}

/**
 * Store a plain JSON value at the edge, best effort.
 *
 * The no-envelope counterpart of `edgeCachedJson`: used for a last-known-good
 * snapshot that deliberately outlives a shorter fresh window. The runtime's
 * Cache API TTL (`s-maxage`) governs how long the entry survives; a failed
 * put is ignored and a missing Cache API is a no-op.
 */
export async function edgePutJson<T>(key: string, maxAgeSeconds: number, value: T): Promise<void> {
	const cache = edgeCache();
	if (!cache) return;
	try {
		await cache.put(
			key,
			new Response(JSON.stringify(value), {
				headers: {
					'Content-Type': 'application/json',
					'Cache-Control': `public, max-age=0, s-maxage=${maxAgeSeconds}`
				}
			})
		);
	} catch {
		// Best-effort only.
	}
}

/** Read a value stored by `edgePutJson`, or null when absent or unreadable. */
export async function edgeReadJson<T>(key: string): Promise<T | null> {
	const cache = edgeCache();
	if (!cache) return null;
	try {
		const hit = await cache.match(key);
		if (!hit) return null;
		return (await hit.json()) as T;
	} catch {
		return null;
	}
}
