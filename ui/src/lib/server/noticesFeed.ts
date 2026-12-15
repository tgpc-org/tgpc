import type { Notice } from '#lib/types.js';

/**
 * Atom feed for the notices list.
 *
 * Notices are chronological and low-volume (a handful a year), which is exactly
 * what a feed is for: visitors can subscribe instead of re-checking the page.
 * The builder is pure and lives here (not in the route) so the XML rules —
 * escaping, stable ids, the `updated` timestamp — are unit-tested directly
 * rather than through a Worker request.
 */

/** XML metacharacters; `&` must be first or it would double-escape the rest. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Atom timestamps are RFC 3339; notices carry a bare `YYYY-MM-DD` date. */
function atomDate(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : new Date(date).toISOString();
}

/** Readable, stable id fragment: "PCI Circular RC No. 1228/2026" -> "pci-circular-rc-no-1228-2026". */
function slug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'notice'
  );
}

/** Atom link targets must be absolute IRIs; notice data stores site-relative paths. */
function absolute(target: string, origin: string): string {
  return target.startsWith('/') ? origin + target : target;
}

export interface FeedOptions {
  /** Origin the feed is served from, so previews do not claim production URLs. */
  origin: string;
  /** Timestamp for an empty feed, which has no entry dates to draw from. */
  now?: Date;
}

export function buildNoticesFeed(notices: Notice[], { origin, now = new Date() }: FeedOptions): string {
  const sorted = [...notices].sort((a, b) => b.date.localeCompare(a.date));
  const updated = sorted.length > 0 ? atomDate(sorted[0].date) : now.toISOString();

  // Entry ids must be unique and permanent. Titles repeat across years, so a
  // collision gets a numeric suffix rather than a dropped entry.
  const used = new Set<string>();
  const entries = sorted.map((notice) => {
    const base = `${origin}/notice#${notice.date}-${slug(notice.title)}`;
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);

    const links = (notice.links ?? [])
      .map((link) => `<a href="${escapeXml(absolute(link.url, origin))}">${escapeXml(link.label)}</a>`)
      .join(' · ');

    // `type="html"` means the value is escaped HTML, which is why the
    // fragment above is escaped rather than wrapped in CDATA.
    return [
      '  <entry>',
      `    <title>${escapeXml(notice.title)}</title>`,
      `    <id>${escapeXml(id)}</id>`,
      `    <updated>${atomDate(notice.date)}</updated>`,
      `    <link rel="alternate" href="${escapeXml(absolute(notice.links?.[0]?.url ?? '/notice', origin))}"/>`,
      `    <content type="html">${escapeXml(links)}</content>`,
      '  </entry>'
    ].join('\n');
  });

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    '  <title>TGPC RPh Index — Notices</title>',
    '  <subtitle>Circulars, guidelines and notices published by the Telangana Pharmacy Council</subtitle>',
    `  <id>${escapeXml(`${origin}/notice`)}</id>`,
    `  <link rel="alternate" href="${escapeXml(`${origin}/notice`)}"/>`,
    `  <link rel="self" href="${escapeXml(`${origin}/notice/feed.xml`)}"/>`,
    `  <updated>${updated}</updated>`,
    '  <author>',
    '    <name>TGPC RPh Index</name>',
    '    <uri>' + escapeXml(origin) + '</uri>',
    '  </author>',
    ...entries,
    '</feed>',
    ''
  ].join('\n');
}
