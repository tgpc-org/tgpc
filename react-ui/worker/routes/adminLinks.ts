import { adminLinkGroups } from '../lib/adminLinks.ts';
import { isAuthed } from '../lib/auth.ts';
import type { Ctx } from '../http.ts';

/**
 * The internal link reference, served only to an authenticated admin
 * session: `{ groups: LinkGroup[] }`.
 *
 * The groups — including the credential-bearing URLs from Pages env vars —
 * are assembled server-side per request and returned only behind the session
 * cookie, so the list never enters a client bundle. Fails closed: no/invalid
 * session (or an unconfigured secret) is a flat 403.
 */
export async function GET({ request, env }: Ctx): Promise<Response> {
	if (!(await isAuthed(request, env))) {
		return new Response('Unauthorized', { status: 403 });
	}

	return Response.json(
		{ groups: adminLinkGroups(env) },
		{ headers: { 'Cache-Control': 'no-cache, max-age=0' } }
	);
}
