import type { Ctx } from '../http.ts';
import { authConfig } from '../lib/siteAuth.ts';

/** Public capability flags for the sign-in page (no secrets or user data). */
export async function GET({ env }: Ctx): Promise<Response> {
  return Response.json(authConfig(env), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
