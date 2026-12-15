// Relative .ts imports (not #lib/*.js) so this handler stays importable
// from node:test unit tests (see links.test.ts).
import { adminLinkGroups } from '../../../../lib/server/adminLinks.ts';
import { isAuthed } from '../../../../lib/server/auth.ts';
import type { RequestHandler } from './$types';

/**
 * The internal link reference, served only to an authenticated admin
 * session: `{ groups: LinkGroup[] }`.
 *
 * This is the API counterpart of `routes/admin/+page.server.ts` (which
 * embeds the same groups in the page payload for the SvelteKit admin). It
 * exists so non-SvelteKit frontends can render the Links tab without the
 * list ever entering a client bundle: the groups — including the
 * credential-bearing URLs from Pages env vars — are assembled server-side
 * per request and returned only behind the session cookie. Fails closed:
 * no/invalid session (or an unconfigured secret) is a flat 403.
 */
export const GET: RequestHandler = async ({ cookies, platform }) => {
	if (!(await isAuthed(cookies, platform))) {
		return new Response('Unauthorized', { status: 403 });
	}

	return Response.json(
		{ groups: await adminLinkGroups(platform) },
		{ headers: { 'Cache-Control': 'no-cache, max-age=0' } }
	);
};
