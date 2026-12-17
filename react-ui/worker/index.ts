/**
 * Pages Worker entry point (`_worker.js`).
 *
 * Cloudflare calls `fetch` for every request that `_routes.json` includes;
 * only `/api/*` is included, so static assets never touch this file.
 */
import type { Env } from './env.ts';
import { handle } from './router.ts';

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handle(request, env);
  },
};
