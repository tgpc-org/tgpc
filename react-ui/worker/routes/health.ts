import type { Ctx } from '../http.ts';
import { envVal } from '../env.ts';
import { rateLimitedStrict } from '../lib/rateLimitShared.ts';

interface CheckResult {
  status: 'ok' | 'down' | 'stale';
  latency_ms?: number;
  error?: string;
  value?: string;
  hours_ago?: number;
}

/**
 * Public health probe: Supabase reachability and last-sync freshness.
 *
 * Each call costs two PostgREST queries, so an unauthenticated caller could
 * use this as a cheap database load generator. Monitors poll once a minute at
 * most; the strict read tier (30/min per IP) leaves plenty of headroom.
 *
 * Credentials are read from the Worker bindings (service key server-side);
 * health must keep working after anonymous database access is revoked.
 */
export async function GET({ env, ip }: Ctx): Promise<Response> {
  if (await rateLimitedStrict('health:' + ip, env, 30)) {
    return new Response('Too Many Requests', {
      status: 429,
      headers: { 'Retry-After': '60' }
    });
  }

  const supabaseUrl = envVal(env, 'SUPABASE_URL', 'PUBLIC_SUPABASE_URL');
  const supabaseKey = envVal(env, 'SUPABASE_SECRET_KEY');

  const checks: { supabase: CheckResult; last_sync: CheckResult } = {
    supabase: { status: 'down' },
    last_sync: { status: 'down' }
  };

  if (supabaseUrl && supabaseKey) {
    const headers = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
    try {
      const start = Date.now();
      const probe = await fetch(`${supabaseUrl}/rest/v1/rph?select=registration_number&limit=1`, {
        headers
      });
      const latency = Date.now() - start;

      if (probe.ok) {
        checks.supabase = { status: 'ok', latency_ms: latency };
      } else {
        checks.supabase = { status: 'down', error: `HTTP ${probe.status}` };
      }

      // Check last_sync freshness
      const syncResponse = await fetch(
        `${supabaseUrl}/rest/v1/metadata?select=value&key=eq.last_sync&limit=1`,
        { headers }
      );
      if (syncResponse.ok) {
        const rows = (await syncResponse.json()) as { value?: unknown }[];
        const value = rows[0]?.value;
        if (typeof value === 'string' && value !== '') {
          const lastSync = new Date(value);
          const hoursAgo = (Date.now() - lastSync.getTime()) / (1000 * 60 * 60);

          checks.last_sync = {
            status: hoursAgo < 48 ? 'ok' : 'stale',
            value: lastSync.toISOString(),
            hours_ago: Math.round(hoursAgo * 10) / 10
          };
        }
      }
    } catch (e) {
      checks.supabase = { status: 'down', error: String(e) };
    }
  } else {
    checks.supabase = { status: 'down', error: 'Missing Supabase credentials' };
  }

  // Determine overall status
  const allOk = checks.supabase.status === 'ok' && checks.last_sync.status === 'ok';
  const degraded = checks.supabase.status === 'ok' && checks.last_sync.status === 'stale';

  const status = {
    status: allOk ? 'ok' : degraded ? 'degraded' : 'down',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    checks
  };

  const httpStatus = status.status === 'down' ? 503 : 200;

  return Response.json(status, {
    status: httpStatus,
    headers: {
      'Cache-Control': 'no-cache, max-age=0',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
