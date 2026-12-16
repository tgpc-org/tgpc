import type { Ctx } from '../http.ts';
import { edgeCached } from '../lib/edgeCache.ts';

/**
 * Public notices feed (`notice.json`, published by the pipeline).
 *
 * `notice.json` changes only when the pipeline publishes; a 5-minute edge
 * window collapses every visitor's subrequest into one per PoP. The file is a
 * static asset, so it is fetched by absolute URL rather than the route's own
 * path (a Worker has no notion of a relative request).
 */
export async function GET({ url }: Ctx): Promise<Response> {
  return edgeCached(url.origin + '/api/notice', 300, async () => {
    try {
      const response = await fetch(new URL('/notice.json', url.origin));
      if (response.ok) {
        return Response.json(await response.json());
      }
    } catch {
      // Fall through to the empty feed.
    }
    return Response.json([]);
  });
}
