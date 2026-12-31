/**
 * Client for the live public API.
 *
 * Every function mirrors the corresponding API handler exactly:
 * the same paths, the same parameters, and — importantly — the same failure
 * vocabulary. A 429 or a 502 is never reported as "no records": telling a
 * visitor a pharmacist is unregistered because a proxy was busy is the one
 * mistake this app must not make.
 *
 * Requests go to relative `/api/...` paths. In development `vite.config.ts`
 * proxies them to the deployed portal; in production they are same-origin.
 */

import type {
  Category,
  ContactLookup,
  DispatchFile,
  HealthPayload,
  LinkGroup,
  Notice,
  PharmacistRecord,
  StatsPayload,
  UsageReport,
} from './types.ts';
import { MAX_SEARCH_RESULTS } from './searchLimits.ts';
import { parseDispatchName } from './dispatchNames.ts';

/** Why a browser-side call failed, in terms the UI can act on. */
export type ApiFailure =
  | { kind: 'rate-limited'; retryAfterSeconds?: number }
  | { kind: 'unavailable' };

export type RecordLookup =
  | { kind: 'ok'; record: PharmacistRecord }
  | { kind: 'invalid' }
  | { kind: 'not-found' }
  | ApiFailure;

export type SearchOutcome = { kind: 'ok'; records: PharmacistRecord[] } | ApiFailure;

function failureFrom(response: Response): ApiFailure {
  if (response.status !== 429) return { kind: 'unavailable' };
  const seconds = Number(response.headers.get('retry-after'));
  return Number.isFinite(seconds) && seconds > 0
    ? { kind: 'rate-limited', retryAfterSeconds: Math.ceil(seconds) }
    : { kind: 'rate-limited' };
}

const MAX_QUERY_LENGTH = 200;

/**
 * Strip characters that could alter a PostgREST filter expression or create
 * pathological LIKE patterns. The server re-validates with the same rules, but
 * the two must agree on what is sent.
 */
export function validateQuery(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_QUERY_LENGTH) return '';
  let out = '';
  for (const ch of trimmed) {
    const cp = ch.codePointAt(0)!;
    const isControl = cp < 0x20 || cp === 0x7f;
    out += isControl || ',()%_*'.includes(ch) ? ' ' : ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function parseReg(reg: string): { prefix: string; num: number } {
  const m = reg.match(/^([A-Z]+)(\d+)$/);
  return m ? { prefix: m[1], num: parseInt(m[2], 10) } : { prefix: reg, num: 0 };
}

export function sortByRegistration(data: PharmacistRecord[]): PharmacistRecord[] {
  return [...data].sort((a, b) => {
    const ra = parseReg(a.registration_number);
    const rb = parseReg(b.registration_number);
    if (ra.prefix !== rb.prefix) return ra.prefix.localeCompare(rb.prefix);
    return ra.num - rb.num;
  });
}

/** Relevance ranking — kept in step with the server's ordering. */
export function rankRecords(data: PharmacistRecord[], q: string): PharmacistRecord[] {
  const qq = q.toLowerCase();
  const score = (r: PharmacistRecord): number => {
    const reg = r.registration_number.toLowerCase();
    const name = r.name.toLowerCase();
    const father = (r.father_name || '').toLowerCase();
    if (reg === qq) return 100;
    if (reg.startsWith(qq)) return 90;
    if (name === qq) return 80;
    if (name.startsWith(qq)) return 70;
    if (name.includes(qq)) return 60;
    if (father.includes(qq)) return 40;
    if (reg.includes(qq)) return 30;
    return 0;
  };
  return [...data].sort((a, b) => {
    const sa = score(a);
    const sb = score(b);
    if (sa !== sb) return sb - sa;
    const ra = parseReg(a.registration_number);
    const rb = parseReg(b.registration_number);
    if (ra.prefix !== rb.prefix) return ra.prefix.localeCompare(rb.prefix);
    return ra.num - rb.num;
  });
}

export async function searchRecords(query: string): Promise<SearchOutcome> {
  const q = validateQuery(query);
  // The live app returns nothing below three characters rather than querying.
  if (q.length < 3) return { kind: 'ok', records: [] };
  try {
    const r = await fetch(`/api/search?q=${encodeURIComponent(q)}&lim=${MAX_SEARCH_RESULTS}`);
    if (!r.ok) return failureFrom(r);
    const data = (await r.json()) as PharmacistRecord[];
    return { kind: 'ok', records: rankRecords(data || [], q) };
  } catch {
    return { kind: 'unavailable' };
  }
}

export interface AdvancedFilters {
  name?: string;
  father_name?: string;
  registration_number?: string;
  category?: Category[];
  gender?: string;
  status?: string;
  valid_till?: string;
}

/** True when any refiner would actually narrow the result set. */
export function hasActiveFilters(f: AdvancedFilters): boolean {
  return Boolean(
    (f.name && f.name.trim()) ||
      (f.father_name && f.father_name.trim()) ||
      (f.registration_number && f.registration_number.trim()) ||
      (f.category && f.category.length > 0) ||
      (f.gender && f.gender !== 'Any' && f.gender.trim()) ||
      (f.status && f.status !== 'Any' && f.status.trim()) ||
      (f.valid_till && f.valid_till.trim()),
  );
}

export async function searchWithRefiners(
  query: string,
  f: AdvancedFilters,
): Promise<SearchOutcome> {
  const q = query.trim();
  const hasQ = q.length >= 3;
  const hasFilters = hasActiveFilters(f);
  if (!hasQ && !hasFilters) return { kind: 'ok', records: [] };
  // A plain query keeps the ranked RPC path, as the live app does.
  if (hasQ && !hasFilters) return searchRecords(query);

  try {
    const sp = new URLSearchParams();
    if (hasQ) sp.set('q', q);
    if (f.name?.trim()) sp.set('name', f.name.trim());
    if (f.father_name?.trim()) sp.set('father_name', f.father_name.trim());
    if (f.registration_number?.trim()) sp.set('registration_number', f.registration_number.trim());
    if (f.category && f.category.length > 0) sp.set('category', f.category.join(','));
    if (f.gender && f.gender !== 'Any' && f.gender.trim()) sp.set('gender', f.gender.trim());
    if (f.status && f.status !== 'Any' && f.status.trim()) sp.set('status', f.status.trim());
    if (f.valid_till?.trim()) sp.set('valid_till', f.valid_till.trim());
    const r = await fetch(`/api/refine?${sp.toString()}`);
    if (!r.ok) return failureFrom(r);
    const rows = ((await r.json()) as PharmacistRecord[]) || [];
    return { kind: 'ok', records: hasQ ? rankRecords(rows, q) : sortByRegistration(rows) };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function getRecord(regNo: string): Promise<RecordLookup> {
  const clean = regNo.trim().toUpperCase();
  if (!clean) return { kind: 'invalid' };
  try {
    const r = await fetch(`/api/record?reg=${encodeURIComponent(clean)}`);
    if (r.status === 404) return { kind: 'not-found' };
    if (r.status === 400) return { kind: 'invalid' };
    if (!r.ok) return failureFrom(r);
    return { kind: 'ok', record: (await r.json()) as PharmacistRecord };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** One `/api/stats` round trip; the strip needs both numbers and sync age. */
export async function getStats(): Promise<StatsPayload | null> {
  try {
    const r = await fetch('/api/stats');
    if (!r.ok) return null;
    const d = (await r.json()) as { stats?: StatsPayload['stats']; lastSync?: unknown };
    return {
      stats: d?.stats ?? null,
      lastSync: typeof d?.lastSync === 'string' ? d.lastSync : '',
    };
  } catch {
    return null;
  }
}

export async function getHealth(): Promise<HealthPayload | null> {
  try {
    const r = await fetch('/api/health');
    if (!r.ok) return null;
    return (await r.json()) as HealthPayload;
  } catch {
    return null;
  }
}

/** Fetch outcome for the notices page: a failed request is not "no notices". */
export type NoticesOutcome = { kind: 'ok'; notices: Notice[] } | ApiFailure;

export async function fetchNotices(): Promise<NoticesOutcome> {
  try {
    const resp = await fetch('/api/notice');
    if (!resp.ok) return failureFrom(resp);
    const data = (await resp.json()) as Notice[];
    return { kind: 'ok', notices: [...data].sort((a, b) => b.date.localeCompare(a.date)) };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** Fetch outcome for the dispatch page: a failed request is not "no files". */
export type DispatchOutcome = { kind: 'ok'; files: DispatchFile[] } | ApiFailure;

export async function fetchDispatchFiles(): Promise<DispatchOutcome> {
  try {
    const resp = await fetch('/api/dispatch');
    if (!resp.ok) return failureFrom(resp);
    const rows = (await resp.json()) as { name: string; size?: number; stale?: boolean }[];
    // The listing sends names (and sizes where R2 reported them); the date is
    // derived from the documented DL-DD-MM-YYYY name, exactly as the live page
    // does, so an unexpected name renders as a file without a date instead of
    // a broken card.
    const files = rows
      .map((row) => ({ ...row, parsed: parseDispatchName(row.name) }))
      .sort((a, b) => {
        const da = a.parsed?.date.getTime() ?? 0;
        const db = b.parsed?.date.getTime() ?? 0;
        return db - da;
      });
    return { kind: 'ok', files };
  } catch {
    return { kind: 'unavailable' };
  }
}

/* ── Admin (session-gated) ─────────────────────────────────────────────── */

export type AdminResult =
  | { kind: 'ok' }
  | { kind: 'unauthorized' }
  | { kind: 'rate-limited'; retryAfterSeconds?: number }
  | { kind: 'unavailable' };

/** Log in with the shared staff key; the server sets an HttpOnly cookie. */
export async function adminLogin(secret: string): Promise<AdminResult> {
  try {
    const r = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret }),
    });
    if (r.status === 403) return { kind: 'unauthorized' };
    if (r.status === 429) return failureFrom(r) as { kind: 'rate-limited'; retryAfterSeconds?: number };
    if (!r.ok) return { kind: 'unavailable' };
    return { kind: 'ok' };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function adminLogout(): Promise<void> {
  try {
    await fetch('/api/admin', { method: 'DELETE' });
  } catch {
    /* the client clears its own state regardless */
  }
}

export async function getUsage(): Promise<UsageReport | 'unauthorized' | null> {
  try {
    const r = await fetch('/api/usage');
    if (r.status === 403) return 'unauthorized';
    if (!r.ok) return null;
    return (await r.json()) as UsageReport;
  } catch {
    return null;
  }
}

export async function getContacts(
  reg: string,
): Promise<ContactLookup | 'unauthorized' | 'invalid' | null> {
  try {
    const r = await fetch(`/api/admin/contacts?reg=${encodeURIComponent(reg.trim().toUpperCase())}`);
    if (r.status === 403) return 'unauthorized';
    if (r.status === 400) return 'invalid';
    if (r.status === 404) return { base: null, contact: null };
    if (!r.ok) return null;
    return (await r.json()) as ContactLookup;
  } catch {
    return null;
  }
}

/**
 * Admin link groups, served by the session-gated `/api/admin/links`
 * endpoint (assembled server-side per request; never bundled). The payload
 * is first-party, but it is still validated before rendering: only absolute
 * http(s) URLs survive, so a malformed or hostile value cannot turn into a
 * `javascript:` href.
 */
export type AdminLinksResult = LinkGroup[] | 'unauthorized' | null;

function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

/** Reduce an unknown payload to renderable link groups (defence in depth). */
export function sanitizeLinkGroups(payload: unknown): LinkGroup[] {
  if (!Array.isArray(payload)) return [];
  const groups: LinkGroup[] = [];
  for (const group of payload) {
    if (!group || typeof group !== 'object') continue;
    const { name, items } = group as { name?: unknown; items?: unknown };
    if (typeof name !== 'string' || !Array.isArray(items)) continue;
    const cleanItems = items.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const { heading, url, desc } = item as {
        heading?: unknown;
        url?: unknown;
        desc?: unknown;
      };
      const safeUrl = safeHttpUrl(url);
      if (!safeUrl) return [];
      return [
        {
          heading: typeof heading === 'string' ? heading : '',
          url: safeUrl,
          desc: typeof desc === 'string' ? desc : '',
        },
      ];
    });
    if (cleanItems.length > 0) groups.push({ name, items: cleanItems });
  }
  return groups;
}

export async function getAdminLinks(): Promise<AdminLinksResult> {
  try {
    const r = await fetch('/api/admin/links');
    if (r.status === 403) return 'unauthorized';
    if (!r.ok) return null;
    const data = (await r.json()) as { groups?: unknown };
    return sanitizeLinkGroups(data.groups);
  } catch {
    return null;
  }
}

/* ── Portal auth (Better Auth, session gate) ───────────────────────────── */

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface AuthConfig {
  configured: boolean;
  googleEnabled: boolean;
  signUpEnabled: boolean;
}

export type AuthResult =
  | { kind: 'ok'; user: AuthUser }
  | { kind: 'invalid'; message: string }
  | { kind: 'rate-limited'; retryAfterSeconds?: number }
  | { kind: 'unavailable' };

export type SocialRedirect =
  | { kind: 'redirect'; url: string }
  | { kind: 'invalid'; message: string }
  | { kind: 'rate-limited'; retryAfterSeconds?: number }
  | { kind: 'unavailable' };

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Wrong email or password.',
  ACCESS_DENIED: 'This email is not on the access list.',
  USER_ALREADY_EXISTS: 'An account with this email already exists. Sign in instead.',
  PASSWORD_TOO_SHORT: 'Use a password of at least 8 characters.',
  PASSWORD_TOO_LONG: 'That password is too long.',
  INVALID_EMAIL: 'Enter a valid email address.',
  INVALID_EMAIL_ADDRESS: 'Enter a valid email address.',
  EMAIL_NOT_VERIFIED: 'Verify your email before signing in.',
};

async function authErrorMessage(r: Response): Promise<string> {
  try {
    const data = (await r.json()) as { message?: unknown; code?: unknown };
    const code = typeof data.code === 'string' ? data.code : '';
    if (code && AUTH_ERROR_MESSAGES[code]) return AUTH_ERROR_MESSAGES[code];
    if (typeof data.message === 'string' && data.message.trim() !== '') return data.message;
  } catch {
    /* non-JSON error body */
  }
  return 'Could not sign in. Check your email and password.';
}

function cleanUser(raw: unknown): AuthUser | null {
  if (!raw || typeof raw !== 'object') return null;
  const u = raw as { id?: unknown; email?: unknown; name?: unknown };
  if (typeof u.id !== 'string' || typeof u.email !== 'string') return null;
  return {
    id: u.id,
    email: u.email,
    name: typeof u.name === 'string' ? u.name : u.email,
  };
}

async function authFailure(r: Response): Promise<AuthResult | null> {
  if (r.status === 429) {
    return failureFrom(r) as { kind: 'rate-limited'; retryAfterSeconds?: number };
  }
  if (r.status === 400 || r.status === 401 || r.status === 403) {
    return { kind: 'invalid', message: await authErrorMessage(r) };
  }
  return null;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  try {
    const r = await fetch('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    });
    if (r.ok) {
      const data = (await r.json()) as { user?: unknown };
      const user = cleanUser(data?.user);
      return user ? { kind: 'ok', user } : { kind: 'unavailable' };
    }
    const invalid = await authFailure(r);
    return invalid ?? { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<AuthResult> {
  try {
    const r = await fetch('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() || email.split('@')[0], email: email.trim(), password }),
    });
    if (r.ok) {
      const data = (await r.json()) as { user?: unknown };
      const user = cleanUser(data?.user);
      return user ? { kind: 'ok', user } : { kind: 'unavailable' };
    }
    const invalid = await authFailure(r);
    return invalid ?? { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function startGoogleSignIn(next: string): Promise<SocialRedirect> {
  try {
    const r = await fetch('/api/auth/sign-in/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'google', callbackURL: safeNextPath(next) }),
    });
    if (r.ok) {
      const data = (await r.json()) as { url?: unknown };
      if (typeof data?.url === 'string' && /^https?:\/\//.test(data.url)) {
        return { kind: 'redirect', url: data.url };
      }
      return { kind: 'unavailable' };
    }
    if (r.status === 429) {
      return failureFrom(r) as { kind: 'rate-limited'; retryAfterSeconds?: number };
    }
    if (r.status === 400 || r.status === 401 || r.status === 403) {
      return { kind: 'invalid', message: await authErrorMessage(r) };
    }
    return { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function getAuthSession(): Promise<AuthUser | null> {
  try {
    const r = await fetch('/api/auth/get-session');
    if (!r.ok) return null;
    const data = (await r.json()) as { user?: unknown } | null;
    return cleanUser(data?.user);
  } catch {
    return null;
  }
}

export async function portalSignOut(): Promise<void> {
  try {
    await fetch('/api/auth/sign-out', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
  } catch {
    /* the login page will deny the stale session on the next protected request */
  }
}

export async function getAuthConfig(): Promise<AuthConfig> {
  const fallback: AuthConfig = { configured: false, googleEnabled: false, signUpEnabled: false };
  try {
    const r = await fetch('/api/auth-config');
    if (!r.ok) return fallback;
    const data = (await r.json()) as Partial<AuthConfig>;
    return {
      configured: data.configured === true,
      googleEnabled: data.googleEnabled === true,
      signUpEnabled: data.signUpEnabled === true,
    };
  } catch {
    return fallback;
  }
}

/** Only allow same-origin relative paths as post-login destinations. */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  try {
    const base = 'https://tgpc.invalid';
    const parsed = new URL(raw, base);
    if (parsed.origin !== base) return '/';
    if (parsed.pathname === '/login' || parsed.pathname.startsWith('/login/')) return '/';
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return '/';
  }
}
