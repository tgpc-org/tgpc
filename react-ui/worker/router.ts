/**
 * API router.
 *
 * One Worker handles every `/api/*` request; `_routes.json` keeps static
 * assets out of it. The table below is the complete public surface, so adding
 * an endpoint is a single entry here plus its handler module.
 */
import type { Env } from './env.ts';
import type { Ctx } from './http.ts';
import { requestIp, withSecurityHeaders } from './http.ts';
import * as admin from './routes/admin.ts';
import * as adminContacts from './routes/adminContacts.ts';
import * as adminLinks from './routes/adminLinks.ts';
import * as authConfig from './routes/authConfig.ts';
import * as dispatch from './routes/dispatch.ts';
import * as dispatchFile from './routes/dispatchFile.ts';
import * as health from './routes/health.ts';
import * as notice from './routes/notice.ts';
import * as noticeFile from './routes/noticeFile.ts';
import * as photo from './routes/photo.ts';
import * as record from './routes/record.ts';
import * as refine from './routes/refine.ts';
import * as search from './routes/search.ts';
import * as stats from './routes/stats.ts';
import * as usage from './routes/usage.ts';

interface Route {
  method: 'GET' | 'POST' | 'DELETE';
  pattern: RegExp;
  /** Capture-group names, in order, for the dynamic routes. */
  params?: string[];
  handler: (ctx: Ctx) => Promise<Response>;
}

const routes: Route[] = [
  { method: 'GET', pattern: /^\/api\/stats$/, handler: stats.GET },
  { method: 'GET', pattern: /^\/api\/auth-config$/, handler: authConfig.GET },
  { method: 'GET', pattern: /^\/api\/search$/, handler: search.GET },
  { method: 'GET', pattern: /^\/api\/record$/, handler: record.GET },
  { method: 'GET', pattern: /^\/api\/refine$/, handler: refine.GET },
  { method: 'GET', pattern: /^\/api\/notice$/, handler: notice.GET },
  { method: 'GET', pattern: /^\/api\/health$/, handler: health.GET },
  { method: 'GET', pattern: /^\/api\/dispatch$/, handler: dispatch.GET },
  {
    method: 'GET',
    pattern: /^\/api\/dispatch\/([^/]+)$/,
    params: ['name'],
    handler: dispatchFile.GET,
  },
  {
    method: 'GET',
    pattern: /^\/api\/notice-file\/([^/]+)$/,
    params: ['name'],
    handler: noticeFile.GET,
  },
  {
    method: 'GET',
    pattern: /^\/api\/photo\/([^/]+)$/,
    params: ['registration_number'],
    handler: photo.GET,
  },
  { method: 'POST', pattern: /^\/api\/admin$/, handler: admin.POST },
  { method: 'DELETE', pattern: /^\/api\/admin$/, handler: admin.DELETE },
  { method: 'GET', pattern: /^\/api\/admin\/links$/, handler: adminLinks.GET },
  { method: 'GET', pattern: /^\/api\/admin\/contacts$/, handler: adminContacts.GET },
  { method: 'GET', pattern: /^\/api\/usage$/, handler: usage.GET },
];

/** Decode a path segment, or null when the percent-encoding is malformed. */
function decodeSegment(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function methodNotAllowed(allowed: string[]): Response {
  return new Response('Method Not Allowed', {
    status: 405,
    headers: { Allow: [...new Set(allowed)].join(', ') },
  });
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  // `/api/stats/` and `/api/stats` are the same endpoint; deeper trailing
  // slashes are not collapsed because a dispatch PDF name could not contain
  // one anyway.
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

  if (!path.startsWith('/api/') && path !== '/api') {
    return withSecurityHeaders(new Response('Not Found', { status: 404 }));
  }

  const isHead = request.method === 'HEAD';
  const method = isHead ? 'GET' : request.method;

  const matches = routes.filter((route) => route.pattern.test(path));
  if (matches.length === 0) {
    return withSecurityHeaders(new Response('Not Found', { status: 404 }));
  }

  const route = matches.find((candidate) => candidate.method === method);
  if (!route) {
    return withSecurityHeaders(methodNotAllowed(matches.map((candidate) => candidate.method)));
  }

  const match = route.pattern.exec(path);
  const params: Record<string, string> = {};
  for (const [index, name] of (route.params ?? []).entries()) {
    const decoded = decodeSegment(match?.[index + 1] ?? '');
    if (decoded === null) return withSecurityHeaders(new Response('Not Found', { status: 404 }));
    params[name] = decoded;
  }

  const response = await route.handler({
    request,
    env,
    url,
    ip: requestIp(request),
    params,
  });

  if (isHead) {
    return withSecurityHeaders(
      new Response(null, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    );
  }
  return withSecurityHeaders(response);
}
