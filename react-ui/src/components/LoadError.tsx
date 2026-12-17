/**
 * Shared load-failure block for pages whose data comes from `/api/*`.
 *
 * A 429 or a 5xx is reported as "unavailable" with a retry, never rendered as
 * an empty list: telling a visitor there are no notices or dispatch files
 * because the service did not answer is a false negative.
 */
import { ArrowClockwiseIcon, WarningCircleIcon } from '@phosphor-icons/react';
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
      className="flex flex-col items-center gap-3 rounded-2xl border px-4 py-12 text-center"
      style={{ borderColor: 'rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.06)' }}
    >
      <span
        className="grid h-11 w-11 place-items-center rounded-2xl"
        style={{ background: 'rgba(239,68,68,0.12)', color: 'var(--t-ink)' }}
        aria-hidden="true"
      >
        <WarningCircleIcon size={22} />
      </span>
      <div className="space-y-1">
        <p className="text-base font-semibold text-[var(--t-ink)]">{title}</p>
        <p className="max-w-md text-sm text-[var(--t-muted)]">{detail}</p>
      </div>
      <button type="button" onClick={onRetry} className="btn btn-outline">
        <ArrowClockwiseIcon size={15} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}
