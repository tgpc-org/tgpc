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

/**
 * The subset of the Cloudflare D1 binding Better Auth's SQLite dialect uses.
 *
 * Kept structural (rather than importing @cloudflare/workers-types) so the
 * worker tests and the Pages runtime share one plain TypeScript contract.
 */
export interface AuthPreparedStatement {
  bind(...values: unknown[]): AuthPreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{
    results: T[];
    meta: { changes: number; last_row_id: number };
  }>;
}

export interface AuthDatabase {
  prepare(query: string): AuthPreparedStatement;
  batch<T = unknown>(
    statements: AuthPreparedStatement[]
  ): Promise<Array<{ results: T[]; meta: { changes: number; last_row_id: number } }>>;
  exec(query: string): Promise<unknown>;
}

/** Cloudflare Pages static-assets binding, available in advanced mode. */
export interface StaticAssets {
  fetch(request: Request): Promise<Response>;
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
  /** Better Auth signing/encryption secret (32+ chars). */
  BETTER_AUTH_SECRET?: string;
  /** Optional canonical origin; defaults to the request origin in local/preview. */
  BETTER_AUTH_URL?: string;
  /** Comma/space separated email allowlist; supports @domain and *@domain rules. */
  AUTH_ALLOWED_EMAILS?: string;
  /** Optional Google OAuth provider (free, no email delivery needed). */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  AUTH_DB?: AuthDatabase;
  DISPATCH?: DispatchBucket;
  ASSETS?: StaticAssets;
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
