/**
 * Admin: centered staff login (show/hide + Unlock), section tabs for usage,
 * internal links and contact lookup. Session-gated endpoints only; no secrets
 * in the client bundle.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowClockwiseIcon,
  ArrowSquareOutIcon,
  CopyIcon,
  EyeIcon,
  EyeSlashIcon,
  LockKeyIcon,
} from '@phosphor-icons/react';
import {
  adminLogin,
  adminLogout,
  getAdminLinks,
  getContacts,
  getUsage,
  type AdminResult,
} from '../lib/api';
import type { ContactLookup, LinkGroup, UsageReport } from '../lib/types';
import { Button } from '../components/ui/Button';
import { Segmented } from '../components/ui/Segmented';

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

const PROFILE_BOX = 'card overflow-hidden';
const PROFILE_HEAD =
  'border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-4 py-3 font-display text-sm font-semibold text-[var(--t-ink)]';
const ERROR_CHIP =
  'inline-block rounded-lg border px-2.5 py-1.5 text-xs font-medium text-[var(--t-ink)]';
const ERROR_CHIP_STYLE = {
  background: 'var(--t-danger-soft)',
  borderColor: 'var(--t-danger-border)',
};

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
      <div className="flex h-full min-h-0 flex-col items-center justify-center overflow-y-auto py-8" aria-busy="true">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--t-ink)]">Admin</h1>
        <div className="mt-8 w-full max-w-sm space-y-3">
          <div className="skeleton h-11 w-full" />
          <div className="skeleton h-11 w-full" />
        </div>
      </div>
    );
  }

  if (auth === 'locked') {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-y-auto py-4">
        <div className="card-elevated m-auto w-full max-w-[420px] overflow-hidden">
          <div
            className="h-1.5 w-full"
            style={{ background: 'linear-gradient(90deg, #00cc66 0%, #067647 60%, #2563eb 100%)' }}
            aria-hidden="true"
          />
          <div className="p-6 sm:p-8">
            <div
              className="mx-auto grid h-12 w-12 place-items-center rounded-2xl"
              style={{ background: 'var(--t-primary-soft)', color: 'var(--t-primary)' }}
              aria-hidden="true"
            >
              <LockKeyIcon size={22} />
            </div>
            <h1 className="mt-4 text-center font-display text-2xl font-bold tracking-tight text-[var(--t-ink)]">
              Admin
            </h1>
            <p className="mt-1.5 text-center text-sm text-[var(--t-muted)]">
              Staff access to usage, internal links and contact lookup.
            </p>
            <form onSubmit={signIn} className="mt-6">
              <label htmlFor="admin-password" className="type-label">
                Staff password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-password"
                  type={show ? 'text' : 'password'}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="Enter password"
                  disabled={signingIn}
                  autoComplete="current-password"
                  className="input pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? (
                    <EyeSlashIcon size={17} aria-hidden="true" />
                  ) : (
                    <EyeIcon size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              <button
                type="submit"
                disabled={signingIn}
                aria-busy={signingIn}
                className="btn btn-primary mt-4 w-full"
              >
                {signingIn ? 'Checking…' : 'Unlock'}
              </button>
              {loginError && (
                <p role="status" className={`${ERROR_CHIP} mt-3 w-full text-center`} style={ERROR_CHIP_STYLE}>
                  {loginError}
                </p>
              )}
            </form>
            <p className="mt-6 border-t pt-4 text-center text-[0.7rem] text-[var(--t-muted)]" style={{ borderColor: 'var(--t-border)' }}>
              Authorized staff only · Session cookie, nothing stored in this browser
            </p>
          </div>
        </div>
      </div>
    );
  }

  const TABS: Array<{ id: Tab; label: string }> = [
    { id: 'usage', label: 'Usage' },
    { id: 'links', label: 'Internal links' },
    { id: 'contacts', label: 'Contacts' },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 sm:gap-4">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <p className="type-label flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--t-danger)' }} aria-hidden="true" />
            Staff tools
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[var(--t-ink)] sm:text-4xl">
            Admin
          </h1>
        </div>
        <Button variant="outline" onClick={() => void signOut()}>
          Log out
        </Button>
      </div>

      <div className="-mx-1 flex shrink-0 gap-1 overflow-x-auto px-1">
        <Segmented
          label="Admin sections"
          className="inline-flex w-auto"
          itemClassName="flex-none px-4"
          value={tab}
          onChange={setTab}
          options={TABS.map((t) => ({ value: t.id, label: t.label }))}
        />
      </div>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">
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
    <section aria-label="Service usage" className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-xs text-[var(--t-muted)]">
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
        <Button variant="primary" onClick={() => void load()} disabled={state === 'loading'}>
          <ArrowClockwiseIcon size={15} aria-hidden="true" />
          {state === 'loading' ? 'Loading…' : 'Refresh'}
        </Button>
      </div>

      {report?.missing_vars?.length ? (
        <div
          className="rounded-xl border px-3.5 py-2.5 text-xs text-[var(--t-ink)]"
          style={{ background: 'var(--t-danger-soft)', borderColor: 'var(--t-danger-border)' }}
        >
          <strong>Note:</strong> Some credentials are not configured as Cloudflare Pages environment variables:{' '}
          {report.missing_vars.join(', ')}. Set them in the Cloudflare dashboard for live data.
        </div>
      ) : null}

      {state === 'error' ? (
        <div className={ERROR_CHIP} style={ERROR_CHIP_STYLE}>
          {error}
        </div>
      ) : null}

      {state === 'loading' ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="card space-y-3 p-4">
              <div className="skeleton h-4 w-36" />
              <div className="skeleton h-4 w-full" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : report ? (
        <div className="space-y-4">
          {report.services.map((service) => (
            <div key={service.name} className={PROFILE_BOX}>
              <div className={PROFILE_HEAD}>{service.name}</div>
              {service.error ? (
                <div
                  className="px-4 py-3 text-xs text-[var(--t-ink)]"
                  style={{ background: 'var(--t-danger-soft)' }}
                >
                  {service.error}
                </div>
              ) : service.items.length === 0 ? (
                <div className="px-4 py-3 text-xs text-[var(--t-muted)]">No data available.</div>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--t-border)] text-left text-[0.6875rem] uppercase tracking-wider text-[var(--t-muted)]">
                      <th className="px-4 py-2.5 font-semibold">Metric</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {service.items.map((item) => (
                      <tr key={item.label} className="border-b border-[var(--t-border)] last:border-b-0">
                        <td className="px-4 py-2.5 text-[var(--t-ink-soft)]">{item.label}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-[var(--t-ink)]">{item.used}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      ) : !error ? (
        <div className="card px-4 py-8 text-center text-sm text-[var(--t-muted)]">No usage data yet.</div>
      ) : null}
    </section>
  );
}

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
      <div className="card space-y-3 p-5" aria-busy="true">
        <div className="skeleton h-5 w-40" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-4 w-5/6" />
        <div className="skeleton h-4 w-2/3" />
      </div>
    );
  }

  if (state === 'unauthorized')
    return (
      <div className={ERROR_CHIP} style={ERROR_CHIP_STYLE}>
        Unauthorized
      </div>
    );
  if (state === 'error')
    return (
      <div className={ERROR_CHIP} style={ERROR_CHIP_STYLE}>
        Server error
      </div>
    );

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.name} className={PROFILE_BOX}>
          <h2 className={PROFILE_HEAD}>{group.name}</h2>
          <div className="divide-y divide-[var(--t-border)]">
            {group.items.map((item) => (
              <div key={item.url} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <span className="min-w-0 flex-1 break-all font-mono text-xs text-[var(--t-link)]">
                  {item.url}
                </span>
                <button
                  type="button"
                  onClick={() => void copyUrl(item.url)}
                  className="btn btn-outline min-h-9 px-3"
                >
                  <CopyIcon size={14} aria-hidden="true" />
                  {copied === item.url ? 'Copied!' : 'Copy'}
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary min-h-9 px-3 no-underline"
                >
                  Open
                  <ArrowSquareOutIcon size={14} aria-hidden="true" />
                </a>
              </div>
            ))}
          </div>
        </section>
      ))}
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
    <section aria-label="Contact lookup" className="space-y-4">
      <form onSubmit={run} className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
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
          className="input min-w-0 flex-1 font-mono"
        />
        <button type="submit" disabled={state === 'loading'} className="btn btn-primary shrink-0">
          {state === 'loading' ? 'Looking up…' : 'Look up'}
        </button>
      </form>

      {state === 'error' ? (
        <div className={ERROR_CHIP} style={ERROR_CHIP_STYLE}>
          {error}
        </div>
      ) : null}

      {state === 'loading' ? (
        <div className="card space-y-2.5 p-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-4" style={{ width: '55%' }} />
          ))}
        </div>
      ) : lookup?.base ? (
        <div className="space-y-4">
          <div className={PROFILE_BOX}>
            <div className={PROFILE_HEAD}>
              <span className="font-mono">{lookup.base.registration_number}</span> — {lookup.base.name}
            </div>
            <table className="w-full text-xs">
              <tbody>
                {baseRows.map(([label, value]) => (
                  <tr key={label} className="border-b border-[var(--t-border)] last:border-b-0">
                    <td className="px-4 py-2.5 text-[var(--t-muted)]">{label}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[var(--t-ink)]">{value || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {contactEmpty(lookup.contact) ? (
            <div className="card px-4 py-5 text-xs text-[var(--t-muted)]">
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
                        <td className="px-4 py-2.5 text-[var(--t-muted)]">{CONTACT_LABELS[key] ?? key}</td>
                        <td className="break-all px-4 py-2.5 text-right font-mono text-[var(--t-ink)]">{value || '—'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : state === 'ready' && lookup && !lookup.base ? (
        <div className={ERROR_CHIP} style={ERROR_CHIP_STYLE}>
          No such record
        </div>
      ) : null}
    </section>
  );
}
