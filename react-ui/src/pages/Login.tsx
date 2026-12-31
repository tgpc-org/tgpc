/**
 * Portal sign-in (Better Auth). Public route: the Worker redirects protected
 * pages here when there is no verified, allowlisted session.
 */
import { useEffect, useState } from 'react';
import { EyeIcon, EyeSlashIcon, LockKeyIcon } from '@phosphor-icons/react';
import {
  getAuthConfig,
  safeNextPath,
  signInWithEmail,
  signUpWithEmail,
  startGoogleSignIn,
  type AuthConfig,
  type AuthResult,
} from '../lib/api';
import { useSearchParams } from '../lib/router';

type Mode = 'signin' | 'signup';

function resultMessage(result: AuthResult): string {
  switch (result.kind) {
    case 'invalid':
      return result.message;
    case 'rate-limited':
      return `Too many attempts. Try again${result.retryAfterSeconds ? ` in ${result.retryAfterSeconds}s` : ' in a minute'}.`;
    case 'unavailable':
      return 'Sign-in is temporarily unavailable. The site gate may not be configured yet.';
    default:
      return '';
  }
}

export default function Login() {
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getAuthConfig().then((c) => {
      if (!cancelled) setConfig(c);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (email.trim() === '' || password === '') {
      setError('Enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Use a password of at least 8 characters.');
      return;
    }
    setSubmitting(true);
    setError('');
    const result =
      mode === 'signup'
        ? await signUpWithEmail(name, email, password)
        : await signInWithEmail(email, password);
    if (result.kind === 'ok') {
      window.location.assign(next);
      return;
    }
    setError(resultMessage(result));
    setSubmitting(false);
  };

  const google = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    const result = await startGoogleSignIn(next);
    if (result.kind === 'redirect') {
      window.location.assign(result.url);
      return;
    }
    setError(resultMessage(result));
    setSubmitting(false);
  };

  return (
    <div className="app-backdrop flex min-h-dvh items-center justify-center overflow-y-auto px-4 py-8">
      <main className="w-full max-w-[420px]">
        <div className="card-elevated overflow-hidden">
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
              TGPC RPh Index
            </h1>
            <p className="mt-1.5 text-center text-sm text-[var(--t-muted)]">
              {mode === 'signup'
                ? 'Create an account with an approved email.'
                : 'Sign in to access the registry portal.'}
            </p>

            {config && !config.configured ? (
              <div
                role="status"
                className="mt-5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed text-[var(--t-ink)]"
                style={{ background: 'var(--t-danger-soft)', borderColor: 'var(--t-danger-border)' }}
              >
                Portal sign-in has not been configured yet. Public notices and shared file links still work.
              </div>
            ) : null}

            <form onSubmit={submit} className="mt-6 space-y-3">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="login-name" className="type-label">
                    Name
                  </label>
                  <input
                    id="login-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    disabled={submitting}
                    autoComplete="name"
                    className="input mt-1.5"
                  />
                </div>
              )}

              <div>
                <label htmlFor="login-email" className="type-label">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={submitting}
                  autoComplete="email"
                  required
                  className="input mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="type-label">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                    disabled={submitting}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    className="input pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-none bg-transparent text-[var(--t-muted)] transition-colors hover:bg-[var(--t-surface)] hover:text-[var(--t-ink)]"
                    aria-label={show ? 'Hide password' : 'Show password'}
                  >
                    {show ? <EyeSlashIcon size={17} aria-hidden="true" /> : <EyeIcon size={17} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                aria-busy={submitting}
                className="btn btn-primary mt-1 w-full"
              >
                {submitting ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
              </button>

              {error && (
                <p
                  role="status"
                  className="rounded-lg border px-2.5 py-2 text-center text-xs font-medium text-[var(--t-ink)]"
                  style={{ background: 'var(--t-danger-soft)', borderColor: 'var(--t-danger-border)' }}
                >
                  {error}
                </p>
              )}
            </form>

            {config?.googleEnabled && (
              <>
                <div className="mt-5 flex items-center gap-3 text-[0.68rem] uppercase tracking-wider text-[var(--t-muted)]">
                  <span className="h-px flex-1" style={{ background: 'var(--t-border)' }} />
                  or
                  <span className="h-px flex-1" style={{ background: 'var(--t-border)' }} />
                </div>
                <button
                  type="button"
                  onClick={() => void google()}
                  disabled={submitting}
                  className="btn btn-outline mt-4 w-full"
                >
                  Continue with Google
                </button>
              </>
            )}

            {config?.signUpEnabled && (
              <p className="mt-5 text-center text-xs text-[var(--t-muted)]">
                {mode === 'signin' ? (
                  <>
                    Have an approved email?{' '}
                    <button
                      type="button"
                      className="cursor-pointer border-none bg-transparent p-0 font-semibold text-[var(--t-link)] underline underline-offset-2"
                      onClick={() => {
                        setMode('signup');
                        setError('');
                      }}
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      className="cursor-pointer border-none bg-transparent p-0 font-semibold text-[var(--t-link)] underline underline-offset-2"
                      onClick={() => {
                        setMode('signin');
                        setError('');
                      }}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            )}

            <p
              className="mt-6 border-t pt-4 text-center text-[0.7rem] text-[var(--t-muted)]"
              style={{ borderColor: 'var(--t-border)' }}
            >
              Access is limited to approved email addresses only.
              <br />
              <a href="/notice" className="font-semibold text-[var(--t-link)] underline underline-offset-2">
                View public notices and circulars
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
