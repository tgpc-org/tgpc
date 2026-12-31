import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchDispatchFiles,
  fetchNotices,
  validateQuery,
  sortByRegistration,
  rankRecords,
  sanitizeLinkGroups,
  safeNextPath,
  signInWithEmail,
  signUpWithEmail,
  startGoogleSignIn,
  getAuthSession,
  getAuthConfig,
} from '../src/lib/api';
import type { PharmacistRecord } from '../src/lib/types';

const rec = (reg: string, name: string): PharmacistRecord => ({
  registration_number: reg,
  name,
  father_name: null,
  category: 'BPharm',
  serial_number: 1,
  status: 'Active',
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('validateQuery', () => {
  it('strips control and SQL-wildcard characters', () => {
    expect(validateQuery('ramesh')).toBe('ramesh');
    expect(validateQuery(' ram esh ')).toBe('ram esh');
    expect(validateQuery('a\tb%c(d)*')).toBe('a b c d');
    expect(validateQuery('\u001framesh')).toBe('ramesh');
    expect(validateQuery('')).toBe('');
    expect(validateQuery('x'.repeat(201))).toBe('');
  });
});

describe('sortByRegistration', () => {
  it('sorts alpha prefix then numeric', () => {
    const rows = [rec('TG02', 'B'), rec('TG01', 'A'), rec('DL03', 'C')];
    const out = sortByRegistration(rows).map((r) => r.registration_number);
    expect(out).toEqual(['DL03', 'TG01', 'TG02']);
  });
});

describe('rankRecords', () => {
  it('ranks exact matches first, then prefix, then contains', () => {
    const rows = [
      rec('TG000999', 'Ramesh Kumar'),
      rec('TG000100', 'Ramesh'),
      rec('TG000500', 'Rama Devi'),
      rec('TG000010', 'Suresh Ramesh'),
    ];
    const out = rankRecords(rows, 'ramesh').map((r) => r.registration_number);
    expect(out[0]).toBe('TG000100');
    expect(out).toContain('TG000999');
    expect(out).toContain('TG000010');
  });

  it('is stable on score ties', () => {
    const rows = [rec('TG000002', 'Zed'), rec('TG000001', 'Amy')];
    expect(rankRecords(rows, 'zzz').map((r) => r.name)).toEqual(['Amy', 'Zed']);
  });
});

describe('sanitizeLinkGroups', () => {
  it('keeps http(s) links and drops anything else', () => {
    const out = sanitizeLinkGroups([
      {
        name: 'G',
        items: [
          { heading: 'ok', url: 'https://example.test/a', desc: 'd' },
          { heading: 'js', url: 'javascript:alert(1)', desc: '' },
          { heading: 'data', url: 'data:text/html;base64,x', desc: '' },
          { heading: 'rel', url: '/local/path', desc: '' },
          { heading: 'bad', url: 'not a url', desc: '' },
          { heading: 'num', url: 42, desc: '' },
        ],
      },
    ]);
    expect(out).toEqual([
      { name: 'G', items: [{ heading: 'ok', url: 'https://example.test/a', desc: 'd' }] },
    ]);
  });

  it('drops groups left empty and tolerates junk payloads', () => {
    expect(sanitizeLinkGroups([{ name: 'G', items: [{ heading: 'x', url: 'ftp://x.test', desc: '' }] }])).toEqual([]);
    expect(sanitizeLinkGroups(null)).toEqual([]);
    expect(sanitizeLinkGroups('nope')).toEqual([]);
    expect(sanitizeLinkGroups([{ name: 7, items: [] }, null, 'junk'])).toEqual([]);
  });

  it('coerces missing heading/desc to empty strings', () => {
    const out = sanitizeLinkGroups([{ name: 'G', items: [{ url: 'http://example.test' }] }]);
    expect(out[0].items[0]).toEqual({ heading: '', url: 'http://example.test', desc: '' });
  });
});

describe('fetchNotices', () => {
  it('returns a tagged ok outcome sorted newest first', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify([
            { date: '2025-01-02', title: 'Old' },
            { date: '2026-03-04', title: 'New' },
          ]),
          { status: 200 },
        ),
      ),
    );

    expect(await fetchNotices()).toEqual({
      kind: 'ok',
      notices: [
        { date: '2026-03-04', title: 'New' },
        { date: '2025-01-02', title: 'Old' },
      ],
    });
  });

  it('returns rate-limited with Retry-After, never an empty list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('slow down', { status: 429, headers: { 'retry-after': '60' } })),
    );
    expect(await fetchNotices()).toEqual({ kind: 'rate-limited', retryAfterSeconds: 60 });
  });

  it('returns unavailable on a 502 or a thrown request', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad', { status: 502 })));
    expect(await fetchNotices()).toEqual({ kind: 'unavailable' });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    expect(await fetchNotices()).toEqual({ kind: 'unavailable' });
  });
});

describe('fetchDispatchFiles', () => {
  it('maps a listing to parsed files, newest first, keeping the stale flag', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify([
            { name: 'DL01012025.pdf', size: 100 },
            { name: 'DL02062026.pdf', size: 200, stale: true },
          ]),
          { status: 200 },
        ),
      ),
    );

    const out = await fetchDispatchFiles();
    expect(out.kind).toBe('ok');
    if (out.kind !== 'ok') return;
    expect(out.files.map((f) => f.name)).toEqual(['DL02062026.pdf', 'DL01012025.pdf']);
    expect(out.files[0].stale).toBe(true);
    expect(out.files[0].parsed?.y).toBe('2026');
  });

  it('returns an empty ok outcome for a real empty listing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]', { status: 200 })));
    expect(await fetchDispatchFiles()).toEqual({ kind: 'ok', files: [] });
  });

  it('does not turn an error response or network failure into an empty list', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad', { status: 502 })));
    expect(await fetchDispatchFiles()).toEqual({ kind: 'unavailable' });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('slow down', { status: 429, headers: { 'retry-after': '30' } })),
    );
    expect(await fetchDispatchFiles()).toEqual({ kind: 'rate-limited', retryAfterSeconds: 30 });
  });
});

describe('safeNextPath', () => {
  it('keeps same-origin paths and query strings', () => {
    expect(safeNextPath('/')).toBe('/');
    expect(safeNextPath('/?q=ramesh&cat=BPharm')).toBe('/?q=ramesh&cat=BPharm');
    expect(safeNextPath('/notice?year=2026#latest')).toBe('/notice?year=2026#latest');
  });

  it('rejects external, protocol-relative, backslash and login targets', () => {
    for (const bad of [
      undefined,
      null,
      '',
      'https://evil.test/',
      '//evil.test/',
      '/\\evil.test',
      '/login',
      '/login?next=/',
      'javascript:alert(1)',
    ]) {
      expect(safeNextPath(bad), String(bad)).toBe('/');
    }
  });
});

describe('portal auth API', () => {
  it('signs in and returns the clean user', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({ user: { id: 'u1', email: 'a@example.com', name: 'A', extra: true } }),
          { status: 200 },
        ),
      ),
    );
    expect(await signInWithEmail(' a@example.com ', 'password123')).toEqual({
      kind: 'ok',
      user: { id: 'u1', email: 'a@example.com', name: 'A' },
    });
  });

  it('maps auth error codes to human messages, rate limits and outages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ code: 'INVALID_EMAIL_OR_PASSWORD' }), { status: 401 }),
      ),
    );
    expect(await signInWithEmail('a@example.com', 'bad')).toEqual({
      kind: 'invalid',
      message: 'Wrong email or password.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ code: 'ACCESS_DENIED' }), { status: 403 }),
      ),
    );
    expect(await signUpWithEmail('A', 'a@example.com', 'password123')).toEqual({
      kind: 'invalid',
      message: 'This email is not on the access list.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('slow', { status: 429, headers: { 'retry-after': '30' } })),
    );
    expect(await signInWithEmail('a@example.com', 'x')).toEqual({
      kind: 'rate-limited',
      retryAfterSeconds: 30,
    });

    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad', { status: 502 })));
    expect(await signInWithEmail('a@example.com', 'x')).toEqual({ kind: 'unavailable' });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    expect(await signInWithEmail('a@example.com', 'x')).toEqual({ kind: 'unavailable' });
  });

  it('starts Google sign-in only with a safe redirect URL', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ url: 'https://accounts.google.com/o/oauth2' }), { status: 200 })),
    );
    expect(await startGoogleSignIn('/dispatch')).toEqual({
      kind: 'redirect',
      url: 'https://accounts.google.com/o/oauth2',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ url: 'javascript:alert(1)' }), { status: 200 })),
    );
    expect(await startGoogleSignIn('/')).toEqual({ kind: 'unavailable' });
  });

  it('reads sessions and config, falling back safely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(null), { status: 200 })),
    );
    expect(await getAuthSession()).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ user: { id: 'u1', email: 'a@example.com', name: 'A' } }), {
          status: 200,
        }),
      ),
    );
    expect(await getAuthSession()).toEqual({ id: 'u1', email: 'a@example.com', name: 'A' });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({ configured: true, googleEnabled: true, signUpEnabled: true }),
          { status: 200 },
        ),
      ),
    );
    expect(await getAuthConfig()).toEqual({
      configured: true,
      googleEnabled: true,
      signUpEnabled: true,
    });

    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })));
    expect(await getAuthConfig()).toEqual({
      configured: false,
      googleEnabled: false,
      signUpEnabled: false,
    });
  });
});
