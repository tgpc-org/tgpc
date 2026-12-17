/**
 * Shared visible page heading for the secondary pages (Notices, Dispatch).
 */
import type { ReactNode } from 'react';

export default function PageHeader({
  title,
  description,
  meta,
  children,
}: {
  title: string;
  description?: string;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--t-ink)] sm:text-3xl">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--t-muted)]">{description}</p>
        ) : null}
      </div>
      {meta ? (
        <div className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold text-[var(--t-ink-soft)]"
          style={{ borderColor: 'var(--t-border)', background: 'var(--t-card)' }}
        >
          {meta}
        </div>
      ) : null}
      {children}
    </div>
  );
}
