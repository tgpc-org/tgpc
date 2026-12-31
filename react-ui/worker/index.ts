/**
 * Pages Worker entry point (`_worker.js`).
 *
 * Cloudflare calls `fetch` for every request that `_routes.json` includes.
 * `handleSite` separates public assets/file links from gated app routes and
 * hands `/api/*` to the API router.
 */
import type { Env } from './env.ts';
import { handleSite } from './site.ts';

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleSite(request, env);
  },
};
