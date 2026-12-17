/** Shared empty/zero-results block for the public lists and registry search. */
import type { ReactNode } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';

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
    <div className="card-flat flex flex-col items-center gap-3 px-4 py-12 text-center">
      <span
        className="grid h-11 w-11 place-items-center rounded-2xl"
        style={{ background: 'var(--t-surface)', color: 'var(--t-muted)' }}
        aria-hidden="true"
      >
        <MagnifyingGlassIcon size={20} />
      </span>
      <div className="space-y-1.5">
        <p className="text-base font-semibold text-[var(--t-ink)]">{title}</p>
        {detail ? <div className="mx-auto max-w-md text-sm text-[var(--t-muted)]">{detail}</div> : null}
      </div>
      {children}
      {action ? <div className="flex justify-center pt-1">{action}</div> : null}
    </div>
  );
}
