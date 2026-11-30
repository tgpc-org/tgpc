import type { PageServerLoad } from './$types';
import { dispatchBucket } from '#lib/server/appEnv.js';
import { DISPATCH_PREFIX, dispatchNameFromKey } from '#lib/dispatchNames.js';

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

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

export const load: PageServerLoad = async ({ platform }) => {
  const bucket = dispatchBucket(platform);
  let files: { name: string; size?: number }[] = [];
  if (bucket) {
    try {
      files = await listFromBucket(bucket);
    } catch {
      files = [];
    }
  }
  return { files };
};
