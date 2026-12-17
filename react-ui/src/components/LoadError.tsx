/**
 * Shared load-failure block for pages whose data comes from `/api/*`.
 *
 * A 429 or a 5xx is reported as "unavailable" with a retry, never rendered as
 * an empty list: telling a visitor there are no notices or dispatch files
 * because the service did not answer is a false negative. Mirrors the error
 * block the registry search already shows.
 */
import type { ApiFailure } from '../lib/api';

export function failureCopy(
  failure: ApiFailure,
  subject: string,
): { title: string; detail: string } {
  if (failure.kind === 'rate-limited') {
    return {
      title: 'Too many requests',
      detail: failure.retryAfterSeconds
        ? `Please wait ${failure.retryAfterSeconds} seconds, then try again.`
        : 'Please wait a minute, then try again.',
    };
  }
  return {
    title: `${subject} unavailable`,
    detail: 'The service did not answer. Try again in a moment.',
  };
}

export default function LoadError({
  failure,
  subject,
  onRetry,
}: {
  failure: ApiFailure;
  subject: string;
  onRetry: () => void;
}) {
  const { title, detail } = failureCopy(failure, subject);

  return (
    <div
      role="alert"
      className="space-y-3 rounded-xl border px-4 py-10 text-center"
      style={{ borderColor: 'rgba(239,68,68,0.28)', background: 'rgba(239,68,68,0.06)' }}
    >
      <div
        className="mx-auto h-1 w-10 rounded-full"
        style={{ background: 'rgba(239,68,68,0.55)' }}
        aria-hidden="true"
      />
      <p className="text-[0.95rem] font-semibold" style={{ color: 'var(--t-ink)' }}>
        {title}
      </p>
      <p className="text-[0.8rem]" style={{ color: 'var(--t-muted)' }}>
        {detail}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-full border px-3 py-1.5 text-[0.75rem] font-semibold transition-colors hover:bg-[rgba(0,204,102,0.14)]"
        style={{ borderColor: 'rgba(0,204,102,0.35)', color: 'var(--t-ink)' }}
      >
        Try again
      </button>
    </div>
  );
}
