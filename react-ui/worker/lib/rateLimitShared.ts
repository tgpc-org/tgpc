/**
 * Env-aware wrapper around the pure limiter in `rateLimit.ts`.
 *
 * Route handlers import from here, never from `rateLimit.ts` directly: this
 * module resolves the shared-counter credentials from the Worker bindings.
 * Keeping the split means the limiter logic stays unit-testable without any
 * environment at all.
 *
 * The shared counter is a Postgres RPC because the Workers runtime offers no
 * atomic counter here: KV has no read-modify-write, and Pages Functions do not
 * support the Workers Rate Limiting binding. The Supabase service key is the
 * shared store that does both.
 */
import type { Env } from '../env.ts';
import { envVal } from '../env.ts';
import {
	rateLimited as rateLimitedCore,
	rateLimitedSearch as rateLimitedSearchCore,
	rateLimitedStrict as rateLimitedStrictCore,
	type SharedCounter
} from './rateLimit.ts';

/** Resolve the shared counter, or null when Supabase is unconfigured. */
export function sharedCounter(env: Env): SharedCounter | null {
	const url = envVal(env, 'SUPABASE_URL');
	const secret = envVal(env, 'SUPABASE_SECRET_KEY');
	return url && secret ? { url, secret } : null;
}

export function rateLimited(
	key: string,
	env: Env
): Promise<boolean> {
	return rateLimitedCore(key, { shared: sharedCounter(env) });
}

export function rateLimitedSearch(
	key: string,
	env: Env
): Promise<boolean> {
	return rateLimitedSearchCore(key, { shared: sharedCounter(env) });
}

/**
 * Read-endpoint limiter whose budget the shared counter enforces on every
 * call (see `rateLimitedStrict` in rateLimit.ts for why the local window is
 * not enough on this deployment).
 */
export function rateLimitedStrict(
	key: string,
	env: Env,
	max: number,
	windowMs?: number
): Promise<boolean> {
	return rateLimitedStrictCore(key, max, {
		shared: sharedCounter(env),
		windowMs
	});
}
