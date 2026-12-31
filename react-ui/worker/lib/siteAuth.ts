/**
 * Portal authentication (Better Auth + Cloudflare D1).
 *
 * Only the Worker imports this module. The React client talks to the
 * `/api/auth/*` handler and never receives the signing secret or database
 * binding.
 *
 * Access is allowlist-first and fails closed: no allowlist means nobody may
 * sign up or use the portal, regardless of whether a provider is configured.
 * Session cookies are issued by Better Auth (HttpOnly, Secure on HTTPS,
 * SameSite=Lax) and checked on every protected request.
 */
import { betterAuth } from 'better-auth';
import type { Env } from '../env.ts';
import { envVal } from '../env.ts';

export interface SiteUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}

const MIN_SECRET_LENGTH = 32;

/** Signing secret, or null when missing/too short (never fall back to a default). */
export function authSecret(env: Env): string | null {
  const secret = envVal(env, 'BETTER_AUTH_SECRET', 'AUTH_SECRET');
  return secret && secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

/** Configured allowlist entries, normalised to lowercase. */
export function allowedEmails(env: Env): string[] {
  const raw = envVal(env, 'AUTH_ALLOWED_EMAILS') ?? '';
  return raw
    .split(/[\s,]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Whether an email is on the access list.
 *
 * Exact addresses match directly; `@example.com` and `*@example.com` admit any
 * address at that domain. Empty list denies everyone.
 */
export function isEmailAllowed(email: string, env: Env): boolean {
  const target = email.trim().toLowerCase();
  if (!target) return false;
  return allowedEmails(env).some((entry) => {
    if (entry === target) return true;
    if (entry.startsWith('*@')) return target.endsWith(entry.slice(1));
    if (entry.startsWith('@')) return target.endsWith(entry);
    return false;
  });
}

export interface AuthConfigSummary {
  googleEnabled: boolean;
  signUpEnabled: boolean;
  configured: boolean;
  publicStats: boolean;
}

function googleCredentials(env: Env): { clientId: string; clientSecret: string } | null {
  const clientId = envVal(env, 'GOOGLE_CLIENT_ID', 'AUTH_GOOGLE_CLIENT_ID');
  const clientSecret = envVal(env, 'GOOGLE_CLIENT_SECRET', 'AUTH_GOOGLE_CLIENT_SECRET');
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** Public, non-sensitive capability flags for the login page. */
export function authConfig(env: Env): AuthConfigSummary {
  const configured = Boolean(authSecret(env) && env.AUTH_DB);
  return {
    configured,
    googleEnabled: configured && googleCredentials(env) !== null,
    signUpEnabled: configured && allowedEmails(env).length > 0,
    // Header stats stay visible on public archive pages, so scripts can tell
    // whether this deployment serves /api/stats publicly.
    publicStats: true,
  };
}

export type SiteAuth = ReturnType<typeof createAuth>;

/**
 * Build a Better Auth instance for one request.
 *
 * `baseURL` is pinned by BETTER_AUTH_URL in production; otherwise it follows
 * the request origin so local `wrangler pages dev` and preview deployments
 * work without extra configuration. The allowlist is enforced on account
 * creation/linking here, and again on every session check below so removing an
 * address takes effect immediately for existing accounts too.
 */
export function createAuth(env: Env, url: URL) {
  const secret = authSecret(env);
  const database = env.AUTH_DB;
  if (!secret || !database) return null;

  const baseURL = (envVal(env, 'BETTER_AUTH_URL') ?? url.origin).replace(/\/+$/, '');
  const google = googleCredentials(env);
  const secure = baseURL.startsWith('https://');

  return betterAuth({
    appName: 'TGPC RPh Index',
    baseURL,
    basePath: '/api/auth',
    secret,
    database,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    socialProviders: google
      ? {
          google: {
            clientId: google.clientId,
            clientSecret: google.clientSecret,
          },
        }
      : undefined,
    user: {
      validateUserInfo({ user }) {
        const email = typeof user.email === 'string' ? user.email : '';
        if (!isEmailAllowed(email, env)) {
          return {
            error: 'ACCESS_DENIED',
            errorDescription: 'This email address is not on the access list.',
          };
        }
        return;
      },
    },
    trustedOrigins: [baseURL],
    advanced: {
      cookiePrefix: 'tgpc',
      useSecureCookies: secure,
      ipAddress: {
        ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'],
      },
      // The schema is applied explicitly with the D1 migration; skipping the
      // per-instance introspection keeps every request to a single query path.
      database: { validateSchema: false },
    },
    telemetry: { enabled: false },
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 120,
      customRules: {
        '/sign-in/email': { window: 60, max: 10 },
        '/sign-up/email': { window: 60, max: 5 },
      },
    },
  });
}

/**
 * Resolve a verified, allowlisted portal session from the request cookies.
 *
 * Returns null for missing/invalid sessions, an unconfigured deployment, or a
 * user who has since been removed from the allowlist.
 */
export async function getSiteSession(
  request: Request,
  env: Env,
  url: URL
): Promise<SiteUser | null> {
  const auth = createAuth(env, url);
  if (!auth) return null;
  try {
    const result = await auth.api.getSession({ headers: request.headers });
    const user = result?.user;
    if (!user || !isEmailAllowed(user.email, env)) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      image: typeof user.image === 'string' ? user.image : null,
    };
  } catch {
    return null;
  }
}

/** Forward an `/api/auth/*` request to Better Auth. */
export async function handleAuthRequest(
  request: Request,
  env: Env,
  url: URL
): Promise<Response | null> {
  const auth = createAuth(env, url);
  if (!auth) return null;
  return auth.handler(request);
}
