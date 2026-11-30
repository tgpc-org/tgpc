import { lookupRecord } from '#lib/server/records.js';
import { rateLimitedStrict } from '#lib/server/rateLimitShared.js';
import { mintPhotoToken } from '#lib/server/photoToken.js';
import { envVal } from '#lib/server/appEnv.js';
import type { RequestHandler } from './$types';

/**
 * Public single-record fetch. Reads with the service key server-side and
 * returns the same eleven safe columns the pinned search RPC emits.
 * Rate-limited per IP; no login required.
 *
 * The search page's drawer reads a record through this route. There is no
 * public profile page: `/rph/<reg>` was removed, so nothing server-renders a
 * single record.
 */
export const GET: RequestHandler = async (event) => {
	const { platform, url } = event;

	if (await rateLimitedStrict('record:' + event.getClientAddress(), platform, 60)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '60' }
		});
	}

	const result = await lookupRecord(platform, url.searchParams.get('reg'));

	switch (result.kind) {
		case 'invalid':
			return new Response('Bad registration number', { status: 400 });
		case 'unconfigured':
			return new Response('Not configured', { status: 500 });
		case 'upstream':
			return new Response('Upstream error', { status: 502 });
		case 'not-found':
			return new Response('No such record', { status: 404 });
		case 'ok': {
			const secretKey = envVal(platform, 'SUPABASE_SECRET_KEY') ?? '';
			const record = { ...result.record, photo_sig: mintPhotoToken(result.record.registration_number, secretKey) };
			return new Response(JSON.stringify(record), {
				headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
			});
		}
	}
};
