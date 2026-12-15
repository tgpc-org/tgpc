/**
 * The public dispatch listing, read from the dispatch bucket.
 *
 * Shared by the dispatch page (`routes/dispatch/+page.server.ts`, SSR) and
 * the JSON endpoint (`routes/api/dispatch/+server.ts`) so the two can never
 * disagree about which files exist. The listing is already public — the
 * PDFs themselves download without auth — so serving it as JSON adds no new
 * exposure; it exists so non-SvelteKit frontends (the React build) do not
 * have to scrape the rendered page for file names.
 */

import { DISPATCH_PREFIX, dispatchNameFromKey } from '../dispatchNames.ts';

export interface DispatchFileRow {
	name: string;
	size?: number;
}

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

/** Minimal bucket surface this module needs (easy to fake in tests). */
export interface DispatchListBucket {
	list: (_options: {
		prefix: string;
		limit: number;
		cursor?: string;
	}) => Promise<{
		objects: { key: string; size?: number }[];
		truncated?: boolean;
		cursor?: string;
	}>;
}

export async function listDispatchFiles(bucket: DispatchListBucket): Promise<DispatchFileRow[]> {
	const files: DispatchFileRow[] = [];
	let cursor: string | undefined;

	for (let page = 0; page < MAX_PAGES; page++) {
		const listing = await bucket.list({ prefix: DISPATCH_PREFIX, limit: PAGE_SIZE, cursor });
		for (const obj of listing.objects) {
			const name = dispatchNameFromKey(obj.key);
			if (!name) continue;
			files.push(typeof obj.size === 'number' ? { name, size: obj.size } : { name });
		}
		if (!listing.truncated || !listing.cursor) break;
		cursor = listing.cursor;
	}

	return files;
}
