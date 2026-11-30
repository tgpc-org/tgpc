import type { RequestHandler } from './$types';
import { dispatchBucket } from '#lib/server/appEnv.js';
import { rateLimitedStrict } from '#lib/server/rateLimitShared.js';

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(pdf|jpe?g|png)$/i;

function contentType(name: string): string {
	const lower = name.toLowerCase();
	if (lower.endsWith('.pdf')) return 'application/pdf';
	if (lower.endsWith('.png')) return 'image/png';
	return 'image/jpeg';
}

export const GET: RequestHandler = async ({ params, platform, getClientAddress }) => {
	if (await rateLimitedStrict('notice:' + getClientAddress(), platform, 60)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '60' }
		});
	}

	const name = params.name;
	if (!name || !NAME_RE.test(name) || name.includes('..')) {
		return new Response('Not found', { status: 404 });
	}

	const bucket = dispatchBucket(platform);
	if (!bucket) {
		return new Response('Not found', { status: 404 });
	}

	let obj;
	try {
		obj = await bucket.get(`notice/${name}`);
	} catch {
		return new Response('Not found', { status: 404 });
	}
	if (!obj) {
		return new Response('Not found', { status: 404 });
	}

	const buf = await obj.arrayBuffer();
	const bytes = new Uint8Array(buf);
	const headers = new Headers();
	headers.set('Content-Type', contentType(name));
	headers.set('Content-Disposition', `inline; filename="${name}"`);
	headers.set('Cache-Control', 'public, max-age=3600');
	headers.set('Content-Length', String(bytes.byteLength));
	return new Response(bytes, { headers });
};
