
import { edgeCached } from '#lib/server/edgeCache.js';

export async function GET({ fetch, url }) {
  // notice.json changes only when the pipeline publishes; a 5-minute edge
  // window collapses every visitor's subrequest into one per PoP.
  return edgeCached(url.origin + '/api/notice', 300, async () => {
    try {
      const resp = await fetch('/notice.json');
      if (resp.ok) {
        const data = await resp.json();
        return Response.json(data);
      }
    } catch {}

    return Response.json([]);
  });
}
