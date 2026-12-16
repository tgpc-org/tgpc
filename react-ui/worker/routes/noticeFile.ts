import type { Ctx } from '../http.ts';
import { dispatchBucket } from '../env.ts';
import { rateLimitedStrict } from '../lib/rateLimitShared.ts';

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(pdf|jpe?g|png)$/i;

function contentType(name: string): string {
	const lower = name.toLowerCase();
	if (lower.endsWith('.pdf')) return 'application/pdf';
	if (lower.endsWith('.png')) return 'image/png';
	return 'image/jpeg';
}

export async function GET({ params, env, ip }: Ctx): Promise<Response> {
	if (await rateLimitedStrict('notice:' + ip, env, 60)) {
		return new Response('Too Many Requests', {
			status: 429,
			headers: { 'Retry-After': '60' }
		});
	}

	const name = params.name;
	if (!name || !NAME_RE.test(name) || name.includes('..')) {
		return new Response('Not found', { status: 404 });
	}

	const bucket = dispatchBucket(env);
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
}
