import { useCallback, useEffect, useState } from 'react';
import { ArrowsClockwiseIcon, LockIcon, SignOutIcon } from '@phosphor-icons/react';
import { Input, SkeletonLine } from '@cloudflare/kumo';
import PageHeader from '../components/PageHeader';
import NoticePanel from '../components/NoticePanel';
import {
  adminLogin,
  adminLogout,
  getContacts,
  getUsage,
  type AdminResult,
} from '../lib/api';
import type { ContactLookup, UsageReport } from '../lib/types';

type Tab = 'usage' | 'links' | 'contacts';
type AuthState = 'checking' | 'locked' | 'authed';

const TABS: { id: Tab; label: string }[] = [
  { id: 'usage', label: 'Usage' },
  { id: 'links', label: 'Internal links' },
  { id: 'contacts', label: 'Contacts' },
];

function loginMessage(result: AdminResult): string {
  switch (result.kind) {
    case 'unauthorized':
      return 'That key was not accepted.';
    case 'rate-limited':
      return `Too many attempts. Try again${result.retryAfterSeconds ? ` in ${result.retryAfterSeconds}s` : ' in a minute'}.`;
    case 'unavailable':
      return 'The admin service could not be reached. Check the connection and try again.';
    default:
      return '';
  }
}

export default function Admin() {
  const [auth, setAuth] = useState<AuthState>('checking');
  const [secret, setSecret] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState<Tab>('usage');

  // The session lives in an HttpOnly cookie, so the only way to know whether
  // it is still valid is to ask a gated endpoint.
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
    const result = await adminLogin(secret);
    if (result.kind === 'ok') {
      // A 200 is not proof the cookie stuck: some browsers refuse a Secure
      // cookie delivered over plain http on localhost. Probe before trusting it.
      const ok = await probeSession();
      if (ok) {
        setAuth('authed');
        setSecret('');
      } else {
        setLoginError(
          'Signed in, but the session cookie was not retained by this browser. Use Chrome on http://localhost, or verify against the deployed site.',
        );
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
  };

  if (auth === 'checking') {
    return (
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
        <PageHeader title="Admin" description="Staff-only tools for the council." />
        <div className="mt-5 space-y-3">
          <SkeletonLine className="h-[14px] w-[220px]" />
          <SkeletonLine className="h-[14px] w-[320px]" />
        </div>
      </div>
    );
  }

  if (auth === 'locked') {
    return (
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
        <PageHeader
          title="Admin"
          description="Staff-only tools for the council: usage reporting, contact lookup and link health."
          meta={
            <span className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
              Restricted
            </span>
          }
        />

        <form
          onSubmit={signIn}
          className="mt-5 max-w-md rounded-[6px] border border-kumo-hairline p-5"
        >
          <div className="grid size-8 place-items-center rounded-[4px] border border-kumo-hairline text-kumo-subtle">
            <LockIcon size={15} aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-[15px] font-semibold text-kumo-strong">Staff access required</h2>
          <p className="mt-1 text-[13px] leading-5 text-kumo-subtle">
            Enter the access key issued to your council account. Contact details are served only to
            an authenticated session and every lookup is recorded.
          </p>

          <label className="mt-4 block">
            <span className="text-[10px] uppercase tracking-[0.12em] text-kumo-subtle">
              Access key
            </span>
            <Input
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="••••••••••••"
              autoComplete="current-password"
              className="mt-1 h-8 w-full px-2 text-[12px]"
            />
          </label>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={secret.trim() === '' || signingIn}
              aria-busy={signingIn}
              className="h-8 rounded-[4px] bg-tgpc-green px-3 text-[12px] font-semibold text-tgpc-ink transition-colors hover:bg-tgpc-green-dark disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
            >
              {signingIn ? 'Verifying…' : 'Unlock'}
            </button>
            <span className="text-[11px] text-kumo-subtle">
              Key verified server-side · never stored in the browser
            </span>
          </div>

          {loginError && (
            <p role="status" className="mt-3 text-[12px] leading-5 text-kumo-strong">
              {loginError}
            </p>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-7">
      <PageHeader
        title="Admin"
        description="Staff-only tools for the council: usage reporting, contact lookup and internal links."
        meta={
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-kumo-line px-2.5 py-1 text-[11px] font-medium text-kumo-strong hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
          >
            <SignOutIcon size={12} aria-hidden="true" /> Sign out
          </button>
        }
      />

      <div className="mt-4 flex items-center gap-1 border-b border-kumo-hairline" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id
                ? '-mb-px border-b-2 border-tgpc-green px-3 py-2 text-[12px] font-semibold text-kumo-strong'
                : '-mb-px border-b-2 border-transparent px-3 py-2 text-[12px] text-kumo-subtle hover:text-kumo-strong'
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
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
      setError('Session expired. Sign in again.');
      setState('error');
      return;
    }
    if (data === null) {
      setError('The usage report could not be loaded.');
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
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
          {report ? `Generated ${new Date(report.generated_at).toLocaleString('en-IN')}` : 'Service quotas'}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          disabled={state === 'loading'}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-kumo-line px-2.5 py-1 text-[11px] font-medium text-kumo-strong hover:bg-kumo-tint disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
        >
          <ArrowsClockwiseIcon size={12} aria-hidden="true" />
          {state === 'loading' ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {state === 'error' ? (
        <NoticePanel title="Usage unavailable" body={error} />
      ) : state === 'loading' ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonLine key={i} className="h-[14px] w-[60%]" />
          ))}
        </div>
      ) : report ? (
        <div className="grid gap-3 md:grid-cols-2">
          {report.services.map((service) => (
            <div key={service.name} className="rounded-[6px] border border-kumo-hairline">
              <p className="border-b border-kumo-hairline px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-kumo-subtle">
                {service.name}
              </p>
              {service.error ? (
                <p className="px-3 py-2 text-[12px] text-kumo-strong">{service.error}</p>
              ) : (
                <ul className="divide-y divide-kumo-hairline">
                  {service.items.map((item) => (
                    <li key={item.label} className="flex items-baseline justify-between gap-3 px-3 py-2">
                      <span className="text-[12px] text-kumo-default">{item.label}</span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-kumo-subtle">
                        {item.used ?? '—'}
                        {item.limit ? ` / ${item.limit}` : ''} · {item.pct}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {report.missing_vars.length > 0 && (
            <p className="text-[11px] text-kumo-subtle md:col-span-2">
              Not configured: {report.missing_vars.join(', ')}
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}

/**
 * The internal link reference is deliberately server-only in the live app: it
 * maps a government system's endpoints, so it is never put in a browser
 * bundle. This panel therefore does not ship the list; a production cutover
 * must serve it from the authenticated server payload, exactly as
 * `routes/admin/+page.server.ts` does today.
 */
function LinksPanel() {
  return (
    <NoticePanel
      title="Internal link reference"
      body="This list is served only by the authenticated server payload, never bundled client-side. A production cutover must provide it from the server, as the current admin page does."
      icon={<LockIcon size={16} aria-hidden="true" />}
    />
  );
}

function ContactsPanel() {
  const [reg, setReg] = useState('');
  const [lookup, setLookup] = useState<ContactLookup | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState('');

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = reg.trim().toUpperCase();
    if (!clean) return;
    setState('loading');
    setError('');
    setLookup(null);
    const result = await getContacts(clean);
    if (result === 'unauthorized') {
      setError('Session expired. Sign in again.');
      setState('error');
      return;
    }
    if (result === 'invalid') {
      setError('That registration number is not in a recognised format.');
      setState('error');
      return;
    }
    if (result === null) {
      setError('The contact lookup could not be completed.');
      setState('error');
      return;
    }
    setLookup(result);
    setState('ready');
  };

  const contactEntries = Object.entries(lookup?.contact ?? {}).filter(([, v]) => v);

  return (
    <section aria-label="Contact lookup">
      <form onSubmit={run} className="flex max-w-md flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="text-[10px] uppercase tracking-[0.12em] text-kumo-subtle">
            Registration number
          </span>
          <Input
            value={reg}
            onChange={(e) => setReg(e.target.value.toUpperCase())}
            placeholder="TS000687"
            autoComplete="off"
            spellCheck={false}
            className="mt-1 h-8 w-full px-2 font-mono text-[12px]"
          />
        </label>
        <button
          type="submit"
          disabled={reg.trim() === '' || state === 'loading'}
          className="h-8 rounded-[4px] bg-tgpc-green px-3 text-[12px] font-semibold text-tgpc-ink transition-colors hover:bg-tgpc-green-dark disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
        >
          {state === 'loading' ? 'Looking up…' : 'Look up'}
        </button>
      </form>

      <div className="mt-4">
        {state === 'error' ? (
          <NoticePanel title="Lookup failed" body={error} />
        ) : state === 'loading' ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonLine key={i} className="h-[14px] w-[55%]" />
            ))}
          </div>
        ) : state === 'ready' && lookup ? (
          lookup.base === null ? (
            <NoticePanel
              title="No record"
              body="No pharmacist is registered under that number."
            />
          ) : (
            <div className="max-w-2xl rounded-[6px] border border-kumo-hairline">
              <p className="border-b border-kumo-hairline px-3 py-2 text-[13px] font-medium text-kumo-strong">
                {lookup.base.name}{' '}
                <span className="font-mono text-[11px] font-normal text-kumo-subtle">
                  {lookup.base.registration_number}
                </span>
              </p>
              {contactEntries.length === 0 ? (
                <p className="px-3 py-3 text-[12px] text-kumo-subtle">
                  No DG contact record for this registration.
                </p>
              ) : (
                <dl className="divide-y divide-kumo-hairline">
                  {contactEntries.map(([key, value]) => (
                    <div key={key} className="grid grid-cols-[140px_1fr] gap-3 px-3 py-2">
                      <dt className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
                        {key}
                      </dt>
                      <dd className="text-[12px] text-kumo-default">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          )
        ) : null}
      </div>
    </section>
  );
}
