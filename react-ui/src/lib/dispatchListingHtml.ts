/**
 * Development-only helper: derive the dispatch listing from the live page.
 *
 * The real app reads its dispatch listing server-side (`dispatch/+page.server.ts`
 * lists the R2 bucket); `/api/dispatch` is deliberately **403** for the public,
 * so no scrapable JSON exists. That is the right production posture, and this
 * React build will get the listing from the same server-side path once it is
 * wired in.
 *
 * Until then, the dev server needs *some* live listing so the dispatch page can
 * be built against real file names and sizes. This parses the rendered page,
 * which is public, and is used only by `vite.config.ts` in `serve` mode — it is
 * never bundled into the client and never runs in production.
 */

export interface ParsedDispatchRow {
  name: string;
  size?: number;
}

const HREF_RE = /\/api\/dispatch\/([A-Za-z0-9._-]+\.pdf)/g;
const SIZE_RE = /(\d+)\s*KB/;

/**
 * Extract dispatch files from the rendered dispatch page.
 *
 * Names come from the download links (the authoritative list); sizes are read
 * from the nearest "NN KB" label after each link, and simply omitted when the
 * markup does not carry one.
 */
export function parseDispatchListingHtml(html: string): ParsedDispatchRow[] {
  const rows: ParsedDispatchRow[] = [];
  const seen = new Set<string>();

  for (const match of html.matchAll(HREF_RE)) {
    const raw = match[1];
    let name: string;
    try {
      name = decodeURIComponent(raw);
    } catch {
      name = raw;
    }
    if (seen.has(name)) continue;
    seen.add(name);

    const window = html.slice(match.index + match[0].length, match.index + match[0].length + 800);
    const size = SIZE_RE.exec(window);
    rows.push(size ? { name, size: Number(size[1]) * 1024 } : { name });
  }

  return rows;
}
