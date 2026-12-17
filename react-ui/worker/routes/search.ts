import { envVal } from '../env.ts';
import type { Ctx } from '../http.ts';
import { rateLimitedStrict } from '../lib/rateLimitShared.ts';
import { mintPhotoToken } from '../lib/photoToken.ts';
import { withoutPhotoUrl } from '../lib/publicRow.ts';
import { toPublicRecords } from '../lib/db/records.ts';

const MAX_LIM = 200;
/** Mirrors the client's validateQuery() cap so a valid query never 400s here. */
const MAX_QUERY_LENGTH = 200;

/**
 * Public search proxy (the browser never holds a database key). Forwards to
 * the pinned `search_pharmacists` RPC with the service key server-side and
 * clamps `lim` to 1..200 here — the server-side ceiling ARCHITECTURE.md
 * calls for, so no caller can ask for more than the cap by invoking the
 * endpoint directly. Rate-limited per IP; no login required.
 */
export async function GET({ env, url, ip }: Ctx): Promise<Response> {
  if (await rateLimitedStrict('search:' + ip, env, 40)) {
    return new Response('Too Many Requests', {
      status: 429,
      headers: { 'Retry-After': '60' }
    });
  }

  const q = (url.searchParams.get('q') || '').trim();
  if (q.length < 1 || q.length > MAX_QUERY_LENGTH) {
    return new Response('Bad query', { status: 400 });
  }
  const rawLim = Number(url.searchParams.get('lim') || MAX_LIM);
  const lim = Math.min(Math.max(Math.floor(rawLim) || MAX_LIM, 1), MAX_LIM);

  const surl = envVal(env, 'SUPABASE_URL');
  const serviceKey = envVal(env, 'SUPABASE_SECRET_KEY');
  if (!surl || !serviceKey) {
    return new Response('Not configured', { status: 500 });
  }

  try {
    const r = await fetch(`${surl}/rest/v1/rpc/search_pharmacists`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ q, lim })
    });
    if (!r.ok) {
      return new Response('Upstream error', { status: 502 });
    }
    const rows = await r.json();
    const parsed = toPublicRecords(rows);
    if (!parsed) {
      return new Response('Upstream error', { status: 502 });
    }
    if (parsed.dropped > 0) {
      // Drift signal: a row arrived that the UI cannot represent (unknown
      // category, missing name/registration number). Surface it in worker
      // logs instead of quietly returning a shorter result set.
      console.warn(`search: dropped ${parsed.dropped} row(s) failing the record contract`);
    }
    const enriched = parsed.records.map((record) => ({
      ...withoutPhotoUrl(record as unknown as Record<string, unknown>),
      photo_sig: mintPhotoToken(record.registration_number, serviceKey)
    }));
    return new Response(JSON.stringify(enriched), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
  } catch {
    return new Response('Upstream error', { status: 502 });
  }
}
