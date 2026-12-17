/**
 * Worker bindings and secret resolution.
 *
 * Everything the API needs arrives on the `env` object Cloudflare passes to
 * `fetch(request, env, context)`: plain strings for the Pages project's
 * variables/secrets, and live objects for bindings such as the `DISPATCH` R2
 * bucket. There is no build-time env and no per-request framework layer, so a
 * missing value is simply `undefined` and callers fail closed.
 */

/**
 * The subset of the Workers `R2Bucket` API the dispatch, notice and photo
 * routes use.
 */
export interface DispatchBucket {
  list(options?: {
    prefix?: string;
    limit?: number;
    cursor?: string;
  }): Promise<{
    objects: { key: string; size?: number }[];
    truncated?: boolean;
    cursor?: string;
  }>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
}

/** Secrets and bindings attached to the Pages project (all optional: fail closed). */
export interface Env {
  ADMIN_SECRET?: string;
  QUOTA_SECRET?: string;
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_PAT?: string;
  ADMIN_LINK_PHARMACIST_URL?: string;
  ADMIN_LINK_EMAIL_VERIFY_URL?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  DISPATCH?: DispatchBucket;
  [name: string]: unknown;
}

/** First non-empty string among `names`, or null when none is configured. */
export function envVal(env: Env, ...names: string[]): string | null {
  for (const name of names) {
    const value = env[name];
    if (typeof value === 'string' && value !== '') return value;
  }
  return null;
}

/** The `DISPATCH` R2 bucket, or null when the binding is not attached. */
export function dispatchBucket(env: Env): DispatchBucket | null {
  const bucket = env.DISPATCH;
  return bucket && typeof bucket.list === 'function' ? bucket : null;
}
