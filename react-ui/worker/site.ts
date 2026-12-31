/**
 * Site gate: the single request entry point for Pages advanced mode.
 *
 * `_routes.json` sends every non-static path (and all `/api/*`) here. Static
 * files and public links pass straight through; the app shell, protected APIs
 * and admin surface require a verified Better Auth session. Direct notice and
 * dispatch file links stay public by design, matching the requirement that
 * shared files remain usable while the portal itself is not.
 */
import type { Env } from './env.ts';
import { json, withSecurityHeaders } from './http.ts';
import { handle as handleApi } from './router.ts';
import { getSiteSession, handleAuthRequest } from './lib/siteAuth.ts';

const AUTH_BASE = '/api/auth';
const PUBLIC_PAGES = new Set(['/login', '/notice', '/dispatch']);
const PUBLIC_ASSETS = [
  '/favicon.ico',
  '/favicon.svg',
  '/favicon-192.png',
  '/manifest.json',
  '/mode-init.js',
  '/robots.txt',
  '/notice.json',
  '/pdf.svg',
];
const PUBLIC_ASSET_PREFIXES = ['/assets/', '/fonts/'];

/** Collapse trailing slashes (except root), matching the API router. */
export function normalizePath(pathname: string): string {
  if (pathname.length <= 1) return pathname;
  return pathname.replace(/\/+$/, '') || '/';
}

/** Better Auth owns every method under `/api/auth` (and its exact base path). */
export function isAuthPath(path: string): boolean {
  return path === AUTH_BASE || path.startsWith(`${AUTH_BASE}/`);
}

/** Files and public feeds that remain reachable without a portal session. */
export function isPublicApiPath(path: string, method: string): boolean {
  const m = method === 'HEAD' ? 'GET' : method;
  if (m !== 'GET') return false;
  if (
    path === '/api/auth-config' ||
    path === '/api/notice' ||
    path === '/api/stats'
  ) {
    return true;
  }
  if (path.startsWith('/api/notice-file/')) return true;
  // The dispatch page, its listing and direct PDF links are public archive data.
  if (path === '/api/dispatch' || /^\/api\/dispatch\/[^/]+$/.test(path)) return true;
  return false;
}

export function isPublicAssetPath(path: string): boolean {
  if (PUBLIC_ASSETS.includes(path)) return true;
  return PUBLIC_ASSET_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function isPublicPagePath(path: string): boolean {
  return PUBLIC_PAGES.has(path);
}

function notFound(): Response {
  return withSecurityHeaders(new Response('Not Found', { status: 404 }));
}

async function serveAsset(request: Request, env: Env): Promise<Response> {
  if (!env.ASSETS) return notFound();
  const response = await env.ASSETS.fetch(request);
  return withSecurityHeaders(response);
}

async function servePage(request: Request, env: Env, url: URL): Promise<Response> {
  if (!env.ASSETS) return notFound();
  const indexUrl = new URL('/index.html', url.origin);
  const indexRequest = new Request(indexUrl, {
    method: 'GET',
    headers: request.headers,
  });
  const response = await env.ASSETS.fetch(indexRequest);
  const body = request.method === 'HEAD' ? null : response.body;
  return withSecurityHeaders(
    new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  );
}

function loginRedirect(url: URL): Response {
  const next = url.pathname + url.search;
  return withSecurityHeaders(
    new Response(null, {
      status: 302,
      headers: {
        Location: `/login?next=${encodeURIComponent(next)}`,
        'Cache-Control': 'no-store',
      },
    })
  );
}

function unauthorizedJson(): Response {
  return withSecurityHeaders(
    json(
      { error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  );
}

export async function handleSite(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = normalizePath(url.pathname);
  const method = request.method === 'HEAD' ? 'GET' : request.method;

  if (isAuthPath(path)) {
    const response = await handleAuthRequest(request, env, url);
    if (!response) {
      return withSecurityHeaders(
        json(
          { error: 'Authentication is not configured' },
          { status: 503, headers: { 'Cache-Control': 'no-store' } }
        )
      );
    }
    return withSecurityHeaders(response);
  }

  if (path === '/api' || path.startsWith('/api/')) {
    if (isPublicApiPath(path, request.method)) {
      return handleApi(request, env);
    }
    // Existing machine credential path for /api/usage (scripts/CI). A wrong
    // header still reaches the route, which rejects it with 403.
    const quotaHeader = request.headers.get('x-quota-secret');
    if (path === '/api/usage' && quotaHeader !== null) {
      return handleApi(request, env);
    }
    const user = await getSiteSession(request, env, url);
    if (!user) return unauthorizedJson();
    return handleApi(request, env);
  }

  if (method !== 'GET') {
    return withSecurityHeaders(
      new Response('Method Not Allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD' },
      })
    );
  }

  if (isPublicAssetPath(path)) {
    return serveAsset(request, env);
  }

  if (isPublicPagePath(path)) {
    return servePage(request, env, url);
  }

  const user = await getSiteSession(request, env, url);
  if (!user) return loginRedirect(url);
  return servePage(request, env, url);
}
