import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildNoticesFeed, escapeXml } from './noticesFeed.ts';
import type { Notice } from '#lib/types.js';

const ORIGIN = 'https://example.test';

function notice(date: string, title: string, links: Notice['links'] = []): Notice {
  return { date, title, links };
}

test('escapes every XML metacharacter', () => {
  assert.equal(escapeXml('a & b < c > d "e" \'f\''), 'a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;');
});

test('amps are escaped once, not twice', () => {
  assert.equal(escapeXml('&amp;'), '&amp;amp;');
});

test('a notice title with an ampersand stays valid XML', () => {
  const xml = buildNoticesFeed([notice('2026-11-19', 'Rules & Regulations')], { origin: ORIGIN });
  assert.match(xml, /<title>Rules &amp; Regulations<\/title>/);
  assert.doesNotMatch(xml, /Rules & Regulations/);
});

test('entries are newest first and carry RFC 3339 dates', () => {
  const xml = buildNoticesFeed(
    [notice('2024-01-05', 'Older'), notice('2026-11-19', 'Newer')],
    { origin: ORIGIN }
  );
  assert.ok(xml.indexOf('<title>Newer</title>') < xml.indexOf('<title>Older</title>'));
  assert.match(xml, /<updated>2026-11-19T00:00:00Z<\/updated>/);
});

test('feed updated tracks the newest entry, not the build time', () => {
  const xml = buildNoticesFeed([notice('2026-11-19', 'Only')], {
    origin: ORIGIN,
    now: new Date('2030-01-01T00:00:00Z')
  });
  assert.match(xml, /<updated>2026-11-19T00:00:00Z<\/updated>/);
  assert.doesNotMatch(xml, /2030-01-01/);
});

test('an empty feed is still valid and falls back to now', () => {
  const xml = buildNoticesFeed([], { origin: ORIGIN, now: new Date('2026-12-15T10:00:00Z') });
  assert.match(xml, /^<\?xml version="1.0" encoding="utf-8"\?>/);
  assert.match(xml, /<updated>2026-12-15T10:00:00\.000Z<\/updated>/);
  assert.doesNotMatch(xml, /<entry>/);
  assert.match(xml, /<\/feed>/);
});

test('duplicate titles on different dates keep unique ids', () => {
  const xml = buildNoticesFeed(
    [notice('2026-01-01', 'Same'), notice('2026-02-02', 'Same')],
    { origin: ORIGIN }
  );
  const ids = [...xml.matchAll(/<id>(https:[^<]+)<\/id>/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});

test('the same title on the same date gets a numeric suffix', () => {
  const xml = buildNoticesFeed(
    [notice('2026-01-01', 'Repeated'), notice('2026-01-01', 'Repeated')],
    { origin: ORIGIN }
  );
  const ids = [...xml.matchAll(/<id>(https:[^<]+)<\/id>/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.some((id) => id.endsWith('-2')));
});

test('links are escaped HTML and carry the first link as alternate', () => {
  const xml = buildNoticesFeed(
    [notice('2026-11-19', 'Circular', [{ url: 'https://tgpc.test/a.pdf?v=1&x=2', label: 'Circular & Annexure' }])],
    { origin: ORIGIN }
  );
  assert.match(xml, /<link rel="alternate" href="https:\/\/tgpc\.test\/a\.pdf\?v=1&amp;x=2"\/>/);
  assert.match(xml, /<content type="html">&lt;a href=&quot;https:\/\/tgpc\.test\/a\.pdf\?v=1&amp;amp;x=2&quot;&gt;Circular &amp;amp; Annexure&lt;\/a&gt;<\/content>/);
});

test('a notice with no links points at the notices page', () => {
  const xml = buildNoticesFeed([notice('2026-11-19', 'Bare')], { origin: ORIGIN });
  assert.match(xml, /<link rel="alternate" href="https:\/\/example\.test\/notice"\/>/);
  assert.match(xml, /<content type="html"><\/content>/);
});

test('site-relative attachment paths become absolute, as Atom requires', () => {
  const xml = buildNoticesFeed(
    [notice('2026-11-19', 'Circular', [{ url: '/api/notice-file/x.pdf', label: 'Circular' }])],
    { origin: ORIGIN }
  );
  assert.match(xml, /<link rel="alternate" href="https:\/\/example\.test\/api\/notice-file\/x\.pdf"\/>/);
  assert.match(xml, /&lt;a href=&quot;https:\/\/example\.test\/api\/notice-file\/x\.pdf&quot;&gt;/);
  assert.doesNotMatch(xml, /href="\/api\//);
  assert.doesNotMatch(xml, /&quot;\/api\//);
});

test('absolute attachment URLs are left untouched', () => {
  const xml = buildNoticesFeed(
    [notice('2026-11-19', 'Circular', [{ url: 'https://tgpc-org.github.io/x/', label: 'Lookup' }])],
    { origin: ORIGIN }
  );
  assert.match(xml, /<link rel="alternate" href="https:\/\/tgpc-org\.github\.io\/x\/"\/>/);
});

test('self and alternate links use the served origin', () => {
  const xml = buildNoticesFeed([notice('2026-11-19', 'X')], { origin: 'https://preview.test' });
  assert.match(xml, /<link rel="self" href="https:\/\/preview\.test\/notice\/feed\.xml"\/>/);
  assert.match(xml, /<link rel="alternate" href="https:\/\/preview\.test\/notice"\/>/);
});
