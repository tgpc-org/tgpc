/**
 * Shared visible page heading for the secondary pages (Notices, Dispatch).
 */
import type { ReactNode } from 'react';

export default function PageHeader({
  eyebrow,
  title,
  description,
  meta,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="type-label mb-2 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--t-primary)' }} aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--t-ink)] sm:text-4xl">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--t-muted)] sm:text-base">{description}</p>
        ) : null}
      </div>
      {meta ? (
        <div
          className="shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold tabular-nums text-[var(--t-ink-soft)]"
          style={{ borderColor: 'var(--t-border)', background: 'var(--t-card)', boxShadow: 'var(--t-shadow-xs)' }}
        >
          {meta}
        </div>
      ) : null}
      {children}
    </div>
  );
}
