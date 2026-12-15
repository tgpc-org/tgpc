import type { PageServerLoad } from './$types';
import { dispatchBucket } from '#lib/server/appEnv.js';
import { listDispatchFiles } from '#lib/server/dispatchListing.js';
import { edgeCachedJson } from '#lib/server/edgeCache.js';

// The bucket listing is the expensive part of this page (up to 20 R2 list
// calls), and it only changes when the pipeline uploads a new PDF. Five
// minutes keeps a new dispatch visible quickly while repeated visits cost zero
// list calls per PoP.
const LIST_TTL_SECONDS = 300;

export const load: PageServerLoad = async ({ platform, url }) => {
	const bucket = dispatchBucket(platform);
	if (!bucket) return { files: [] };

	try {
		const files = await edgeCachedJson(`${url.origin}/__edge/dispatch-list`, LIST_TTL_SECONDS, () =>
			listDispatchFiles(bucket)
		);
		return { files };
	} catch {
		// A listing failure must not take the page down: an empty list is the old
		// behaviour and is visibly better than an error page for a public index.
		return { files: [] };
	}
};
