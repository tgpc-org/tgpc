/**
 * Shared load-failure block for pages whose data comes from `/api/*`. A 429
 * or 5xx is reported as unavailable with a retry, never as an empty list.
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
      className="flex flex-col items-center gap-3 rounded-2xl border px-4 py-14 text-center"
      style={{ borderColor: 'var(--t-danger-border)', background: 'var(--t-danger-soft)' }}
    >
      <span
        className="grid h-12 w-12 place-items-center rounded-2xl"
        style={{ background: 'var(--t-card)', color: 'var(--t-danger)' }}
        aria-hidden="true"
      >
        <WarningCircleIcon size={22} />
      </span>
      <div className="space-y-1">
        <p className="font-display text-base font-semibold text-[var(--t-ink)]">{title}</p>
        <p className="max-w-md text-sm text-[var(--t-muted)]">{detail}</p>
      </div>
      <button type="button" onClick={onRetry} className="btn btn-primary">
        <ArrowClockwiseIcon size={15} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}
