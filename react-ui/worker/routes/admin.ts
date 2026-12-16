import { SESSION_TTL_SECONDS, createSession, safeEqual } from '../lib/auth.ts';
import { envVal } from '../env.ts';
import type { Ctx } from '../http.ts';
import { clearedSessionCookie, sessionCookie } from '../http.ts';
import { rateLimited } from '../lib/rateLimitShared.ts';

/** Log in: verify the shared secret, then issue an HttpOnly session cookie. */
export async function POST({ request, env, url, ip }: Ctx): Promise<Response> {
  if (await rateLimited(ip, env)) {
    return new Response('Too Many Requests', {
      status: 429,
      headers: { 'Retry-After': '60' }
    });
  }

  const adminSecret = envVal(env, 'ADMIN_SECRET', 'QUOTA_SECRET');
  if (!adminSecret) {
    return new Response('Not configured', { status: 500 });
  }

  const body = await request.json().catch(() => null);
  const rawSecret = (body as { secret?: unknown } | null)?.secret;

  // Always create a session token and always await the same amount of time
  // (crypto constant-time compare + a fixed artificial delay), so responses
  // are indistinguishable for correct and incorrect secrets (timing side
  // channel). Also throttles brute force to ~120 attempts/minute per isolate.
  const [isValid, token] = await Promise.all([
    typeof rawSecret === 'string' ? safeEqual(rawSecret, adminSecret) : Promise.resolve(false),
    createSession(adminSecret),
    new Promise((r) => setTimeout(r, 250))
  ]);

  if (!isValid) {
    return new Response('Unauthorized', { status: 403 });
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': sessionCookie(token, url.protocol === 'https:', SESSION_TTL_SECONDS),
      'Cache-Control': 'no-store'
    }
  });
}

/** Log out: clear the session cookie. */
export async function DELETE(): Promise<Response> {
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': clearedSessionCookie()
    }
  });
}
