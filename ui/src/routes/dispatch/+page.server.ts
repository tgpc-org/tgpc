import type { PageServerLoad } from './$types';
import { dispatchBucket } from '#lib/server/appEnv.js';
import { edgeCachedJson } from '#lib/server/edgeCache.js';
import { DISPATCH_PREFIX, dispatchNameFromKey } from '#lib/dispatchNames.js';

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;
// The bucket listing is the expensive part of this page (up to 20 R2 list
// calls), and it only changes when the pipeline uploads a new PDF. Five
// minutes keeps a new dispatch visible quickly while repeated visits cost zero
// list calls per PoP.
const LIST_TTL_SECONDS = 300;

async function listFromBucket(bucket: App.DispatchBucket) {
  const files: { name: string; size?: number }[] = [];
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

export const load: PageServerLoad = async ({ platform, url }) => {
  const bucket = dispatchBucket(platform);
  if (!bucket) return { files: [] };

  try {
    const files = await edgeCachedJson(
      `${url.origin}/__edge/dispatch-list`,
      LIST_TTL_SECONDS,
      () => listFromBucket(bucket)
    );
    return { files };
  } catch {
    // A listing failure must not take the page down: an empty list is the old
    // behaviour and is visibly better than an error page for a public index.
    return { files: [] };
  }
};
