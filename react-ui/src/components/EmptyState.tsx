/** Shared empty/zero-results block for the public lists and registry search. */
import type { ReactNode } from 'react';

export default function EmptyState({
  title,
  detail,
  action,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-3)] px-4 py-10 text-center">
      <p className="text-[0.95rem] font-semibold text-[var(--t-ink)]">{title}</p>
      {detail ? <p className="mx-auto max-w-md text-[0.8rem] text-[var(--t-muted)]">{detail}</p> : null}
      {children}
      {action ? <div className="flex justify-center pt-1">{action}</div> : null}
    </div>
  );
}
