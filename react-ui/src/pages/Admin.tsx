/**
 * Admin — a port of the earlier live page: centered password login
 * (show/hide + Unlock), ADMIN / USAGE / INTERNAL LINKS / CONTACTS text tabs
 * with LOGOUT at right, usage service tables with Refresh + "Updated …" in
 * IST, server-only link groups with Copy/Open, and contact lookup tables
 * (renewal_validity excluded, labels via CONTACT_LABELS).
 *
 * The one deliberate difference from the earlier server-rendered page: this build is a static
 * SPA, so links come from the session-gated `GET /api/admin/links` endpoint
 * instead of SSR payload — same server-only guarantee, same session gate.
 */
import { useCallback, useEffect, useState } from 'react';
import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react';
import {
  adminLogin,
  adminLogout,
  getAdminLinks,
  getContacts,
  getUsage,
  type AdminResult,
} from '../lib/api';
import type { ContactLookup, LinkGroup, UsageReport } from '../lib/types';

type Tab = 'usage' | 'links' | 'contacts';
type AuthState = 'checking' | 'locked' | 'authed';

const CONTACT_LABELS: Record<string, string> = {
  dob: 'Date of birth',
  date_of_registration: 'Registered on',
  home_address: 'Home address',
  home_state: 'Home state',
  work_study_address: 'Work/study address',
  work_study_state: 'Work/study state',
  mobile_no: 'Mobile',
  email_id: 'Email',
};

function contactEmpty(c: Record<string, string | null> | null): boolean {
  if (!c) return true;
  return Object.values(c).every((v) => v === null || v === '');
}

function loginMessage(result: AdminResult): string {
  switch (result.kind) {
    case 'unauthorized':
      return 'Wrong password';
    case 'rate-limited':
      return `Too many attempts. Try again${result.retryAfterSeconds ? ` in ${result.retryAfterSeconds}s` : ' in a minute'}.`;
    case 'unavailable':
      return 'Server error';
    default:
      return '';
  }
}

const PROFILE_BOX =
  'mb-5 overflow-hidden rounded-lg border border-[var(--t-border)]';
const PROFILE_HEAD =
  'border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-2 text-sm font-semibold';
const ERROR_CHIP =
  'mb-4 inline-block rounded bg-[rgba(239,68,68,0.12)] px-2 py-1 text-xs text-[var(--t-ink)]';

export default function Admin() {
  const [auth, setAuth] = useState<AuthState>('checking');
  const [secret, setSecret] = useState('');
  const [show, setShow] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState<Tab>('usage');

  const probeSession = useCallback(async (): Promise<boolean> => {
    const usage = await getUsage();
    return usage !== 'unauthorized' && usage !== null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    probeSession().then((ok) => {
      if (!cancelled) setAuth(ok ? 'authed' : 'locked');
    });
    return () => {
      cancelled = true;
    };
  }, [probeSession]);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (secret.trim() === '') return;
    setSigningIn(true);
    setLoginError('');
    const result = await adminLogin(secret.trim());
    if (result.kind === 'ok') {
      const ok = await probeSession();
      if (ok) {
        setAuth('authed');
        setSecret('');
      } else {
        setLoginError('Server error');
      }
    } else {
      setLoginError(loginMessage(result));
    }
    setSigningIn(false);
  };

  const signOut = async () => {
    await adminLogout();
    setAuth('locked');
    setTab('usage');
    setSecret('');
  };

  if (auth === 'checking') {
    return (
      <div className="py-16 text-center" aria-busy="true">
        <h1 className="mb-1 text-2xl font-bold">Admin</h1>
        <div className="mx-auto mt-6 max-w-xs space-y-3">
          <div className="h-9 animate-pulse rounded bg-[var(--t-surface)]" />
          <div className="h-9 animate-pulse rounded bg-[var(--t-surface)]" />
        </div>
      </div>
    );
  }

  if (auth === 'locked') {
    return (
      <div className="py-16 text-center">
        <h1 className="mb-1 text-2xl font-bold">Admin</h1>
        <form onSubmit={signIn} className="mx-auto max-w-xs">
          <div className="flex items-center gap-2 rounded border border-[var(--t-border)] bg-[var(--t-bg)] focus-within:border-[#00cc66]">
            <label htmlFor="admin-password" className="sr-only">
              Password
            </label>
            <input
              id="admin-password"
              type={show ? 'text' : 'password'}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Password"
              disabled={signingIn}
              autoComplete="current-password"
              className="min-w-0 flex-1 border-none bg-transparent px-3 py-1.5 text-sm outline-none"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="shrink-0 px-2 py-1 text-sm text-[var(--t-muted)] hover:text-[#00cc66]"
              aria-label={show ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {show ? (
                <EyeSlashIcon size={16} aria-hidden="true" />
              ) : (
                <EyeIcon size={16} aria-hidden="true" />
              )}
            </button>
          </div>
          <button
            type="submit"
            disabled={signingIn}
            aria-busy={signingIn}
            className="mt-2 w-full rounded bg-[#00cc66] px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ color: 'var(--t-ink)' }}
          >
            {signingIn ? 'Checking...' : 'Unlock'}
          </button>
          {loginError && (
            <p role="status" className={ERROR_CHIP + ' mt-2 inline-block'}>
              {loginError}
            </p>
          )}
        </form>
      </div>
    );
  }

  const tabBtn = (id: Tab) => ({
    onClick: () => setTab(id),
    style: {
      textDecoration: 'none' as const,
      padding: '2px 4px',
      fontWeight: 700 as const,
      color: tab === id ? '#00cc66' : 'var(--t-muted)',
      whiteSpace: 'nowrap' as const,
      cursor: 'pointer' as const,
      border: 'none',
      background: 'transparent',
    },
  });

  return (
    <div>
      <div className="flex items-center justify-between pb-1">
        <div className="flex items-center gap-0.5" style={{ fontSize: '0.7rem', paddingBottom: 3 }}>
          <button
            type="button"
            style={{
              textDecoration: 'none',
              padding: '2px 4px',
              fontWeight: 700,
              color: '#ef4444',
              whiteSpace: 'nowrap',
              cursor: 'default',
              border: 'none',
              background: 'transparent',
            }}
          >
            ADMIN
          </button>
          <span style={{ color: 'var(--t-border-soft)', fontWeight: 300, padding: 0, userSelect: 'none' }}>—</span>
          <button type="button" {...tabBtn('usage')}>
            USAGE
          </button>
          <span style={{ color: 'var(--t-border-soft)', fontWeight: 300, padding: 0, userSelect: 'none' }}>/</span>
          <button type="button" {...tabBtn('links')}>
            INTERNAL LINKS
          </button>
          <span style={{ color: 'var(--t-border-soft)', fontWeight: 300, padding: 0, userSelect: 'none' }}>/</span>
          <button type="button" {...tabBtn('contacts')}>
            CONTACTS
          </button>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="shrink-0 rounded border border-[var(--t-border)] px-3 py-1.5 text-xs font-semibold text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface-2)] hover:text-[#ef4444]"
        >
          LOGOUT
        </button>
      </div>

      <div className="mt-2">
        {tab === 'usage' && <UsagePanel />}
        {tab === 'links' && <LinksPanel />}
        {tab === 'contacts' && <ContactsPanel />}
      </div>
    </div>
  );
}

function UsagePanel() {
  const [report, setReport] = useState<UsageReport | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    const data = await getUsage();
    if (data === 'unauthorized') {
      setError('Unauthorized');
      setState('error');
      return;
    }
    if (data === null) {
      setError('Server error');
      setState('error');
      return;
    }
    setReport(data);
    setState('ready');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-label="Service usage">
      <div className="mb-2 flex items-center justify-end whitespace-nowrap">
        <button
          type="button"
          onClick={() => void load()}
          disabled={state === 'loading'}
          className="shrink-0 rounded bg-[#00cc66] px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ color: 'var(--t-ink)' }}
        >
          {state === 'loading' ? 'Loading...' : 'Refresh'}
        </button>
        <span className="ml-1 text-xs text-[var(--t-muted)]">
          {report?.generated_at
            ? `Updated ${new Date(report.generated_at).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false,
              })}`
            : ''}
        </span>
      </div>

      {report?.missing_vars?.length ? (
        <div
          className="mb-4 rounded border px-3 py-2 text-xs text-[var(--t-ink)]"
          style={{ background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.35)' }}
        >
          <strong>Note:</strong> Some credentials are not configured as Cloudflare Pages environment
          variables: {report.missing_vars.join(', ')}. Set them in the Cloudflare dashboard for
          live data.
        </div>
      ) : null}

      {state === 'error' ? <div className={ERROR_CHIP}>{error}</div> : null}

      {state === 'loading' ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-[var(--t-surface)]" />
          ))}
        </div>
      ) : report ? (
        <div>
          {report.services.map((service) => (
            <div key={service.name} className={PROFILE_BOX}>
              <div className={PROFILE_HEAD}>{service.name}</div>
              {service.error ? (
                <div
                  className="px-3 py-3 text-xs text-[var(--t-ink)]"
                  style={{ background: 'rgba(239,68,68,0.12)' }}
                >
                  {service.error}
                </div>
              ) : service.items.length === 0 ? (
                <div className="px-3 py-3 text-xs text-[var(--t-muted)]">No data available.</div>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--t-border)] text-left text-[var(--t-muted)]">
                      <th className="px-3 py-1.5 font-medium">Metric</th>
                      <th className="px-3 py-1.5 text-right font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {service.items.map((item) => (
                      <tr key={item.label} className="border-b border-[var(--t-border)] last:border-b-0">
                        <td className="px-3 py-1.5">{item.label}</td>
                        <td className="px-3 py-1.5 text-right font-mono">{item.used}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      ) : !error ? (
        <div className="px-3 py-3 text-xs text-[var(--t-muted)]">No usage data yet.</div>
      ) : null}
    </section>
  );
}

/**
 * Internal link reference, fetched from the session-gated
 * `/api/admin/links` endpoint (never bundled client-side).
 */
function LinksPanel() {
  const [state, setState] = useState<'loading' | 'ready' | 'unauthorized' | 'error'>('loading');
  const [groups, setGroups] = useState<LinkGroup[]>([]);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    let cancelled = false;
    getAdminLinks().then((result) => {
      if (cancelled) return;
      if (result === 'unauthorized') setState('unauthorized');
      else if (result && result.length > 0) {
        setGroups(result);
        setState('ready');
      } else setState('error');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(() => setCopied((c) => (c === url ? '' : c)), 2000);
    } catch {
      /* clipboard unavailable; the URL stays selectable */
    }
  };

  if (state === 'loading') {
    return (
      <div className="space-y-2 rounded-lg border border-[var(--t-border)] p-4" aria-busy="true">
        <div className="h-5 w-40 animate-pulse rounded bg-[var(--t-surface)]" />
        <div className="h-4 w-full animate-pulse rounded bg-[var(--t-surface)]" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-[var(--t-surface)]" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-[var(--t-surface)]" />
      </div>
    );
  }

  if (state === 'unauthorized') return <div className={ERROR_CHIP}>Unauthorized</div>;
  if (state === 'error') return <div className={ERROR_CHIP}>Server error</div>;

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--t-border)]">
      <div className="divide-y divide-[var(--t-border)]">
        {groups.map((group) => (
          <section key={group.name}>
            <h3 className={PROFILE_HEAD} style={{ color: 'var(--t-ink)' }}>
              {group.name}
            </h3>
            <div className="divide-y divide-[var(--t-border)]">
              {group.items.map((item) => (
                <div key={item.url} className="flex items-center gap-2 px-3 py-1.5">
                  <span className="flex-1 break-all font-mono text-xs text-[var(--t-link)]">
                    {item.url}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyUrl(item.url)}
                    className="shrink-0 rounded border border-[var(--t-border)] px-2 py-1 text-xs font-semibold text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface-2)]"
                  >
                    {copied === item.url ? 'Copied!' : 'Copy'}
                  </button>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded bg-[#00cc66] px-2 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{ color: 'var(--t-ink)' }}
                  >
                    Open
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="inline h-3 w-3"
                      aria-hidden="true"
                    >
                      <path d="M15 3h6v6" />
                      <path d="M10 14 21 3" />
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    </svg>
                  </a>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function ContactsPanel() {
  const [reg, setReg] = useState('');
  const [lookup, setLookup] = useState<ContactLookup | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState('');

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = reg.trim();
    if (!clean || state === 'loading') return;
    setState('loading');
    setError('');
    setLookup(null);
    const result = await getContacts(clean);
    if (result === 'unauthorized') {
      setError('Unauthorized');
      setState('error');
      return;
    }
    if (result === 'invalid') {
      setError('Enter a valid registration number (as printed on the certificate)');
      setState('error');
      return;
    }
    if (result === null) {
      setError('Server error');
      setState('error');
      return;
    }
    setLookup(result);
    setState('ready');
  };

  const baseRows: Array<[string, string | null | undefined]> = lookup?.base
    ? [
        ['Father', lookup.base.father_name],
        ['Category', lookup.base.category],
        ['Gender', lookup.base.gender],
        ['Status', lookup.base.status],
        ['Valid till', lookup.base.validity_date],
      ]
    : [];

  return (
    <section aria-label="Contact lookup">
      <form onSubmit={run} className="mb-3 flex items-center gap-2">
        <label htmlFor="contact-reg" className="sr-only">
          Registration number
        </label>
        <input
          id="contact-reg"
          value={reg}
          onChange={(e) => setReg(e.target.value)}
          placeholder="Registration number (as printed on the certificate)"
          disabled={state === 'loading'}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded border border-[var(--t-border)] bg-transparent px-3 py-1.5 font-mono text-sm outline-none focus-within:border-[#00cc66]"
        />
        <button
          type="submit"
          disabled={state === 'loading'}
          className="shrink-0 rounded bg-[#00cc66] px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ color: 'var(--t-ink)' }}
        >
          {state === 'loading' ? 'Looking up...' : 'Look up'}
        </button>
      </form>

      {state === 'error' ? <div className={ERROR_CHIP}>{error}</div> : null}

      {state === 'loading' ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-4 w-[55%] animate-pulse rounded bg-[var(--t-surface)]" />
          ))}
        </div>
      ) : lookup?.base ? (
        <>
          <div className={PROFILE_BOX}>
            <div className={PROFILE_HEAD}>
              {lookup.base.registration_number} — {lookup.base.name}
            </div>
            <table className="w-full text-xs">
              <tbody>
                {baseRows.map(([label, value]) => (
                  <tr key={label} className="border-b border-[var(--t-border)] last:border-b-0">
                    <td className="px-3 py-1.5 text-[var(--t-muted)]">{label}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{value || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {contactEmpty(lookup.contact) ? (
            <div className="rounded-lg border border-[var(--t-border)] px-3 py-3 text-xs text-[var(--t-muted)]">
              No DG contact record for this registration.
            </div>
          ) : (
            <div className={PROFILE_BOX}>
              <div className={PROFILE_HEAD}>Contact details</div>
              <table className="w-full text-xs">
                <tbody>
                  {Object.entries(lookup.contact ?? {})
                    .filter(([key]) => key !== 'renewal_validity')
                    .map(([key, value]) => (
                      <tr key={key} className="border-b border-[var(--t-border)] last:border-b-0">
                        <td className="px-3 py-1.5 text-[var(--t-muted)]">{CONTACT_LABELS[key] ?? key}</td>
                        <td className="break-all px-3 py-1.5 text-right font-mono">{value || '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : state === 'ready' && lookup && !lookup.base ? (
        <div className={ERROR_CHIP}>No such record</div>
      ) : null}
    </section>
  );
}
