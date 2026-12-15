import type { RequestHandler } from './$types';
import { edgeCached } from '#lib/server/edgeCache.js';
import { buildNoticesFeed } from '#lib/server/noticesFeed.js';
import { fetchNotices } from '#lib/api.js';

/**
 * Atom feed for the notices list, at `/notice/feed.xml`.
 *
 * Same shape as `/api/notice`: edge-cached for 5 minutes per PoP because
 * `notice.json` only changes when the pipeline publishes. An empty or failed
 * upstream still returns a valid feed, so subscribers see "nothing new"
 * rather than an error that some readers treat as unsubscribe-worthy.
 */
export const GET: RequestHandler = async ({ fetch, url }) => {
  const response = await edgeCached(url.origin + '/notice/feed.xml', 300, async () => {
    const notices = await fetchNotices(fetch);
    return new Response(buildNoticesFeed(notices, { origin: url.origin }), {
      headers: {
        'Content-Type': 'application/atom+xml; charset=utf-8',
        // Overwritten with `s-maxage` when the edge cache stores it; this is
        // the fallback for runtimes without `caches.default`.
        'Cache-Control': 'public, max-age=0, s-maxage=300'
      }
    });
  });

  return response;
};
