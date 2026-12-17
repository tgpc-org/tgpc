/**
 * Visible page heading used by the secondary pages. The registry keeps its
 * long descriptive h1 for search engines/screen readers and renders a visible
 * equivalent beside it.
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
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-[var(--t-ink)] sm:text-2xl">{title}</h1>
        {description ? <p className="mt-0.5 max-w-2xl text-sm text-[var(--t-muted)]">{description}</p> : null}
      </div>
      {meta ? <div className="shrink-0 text-xs text-[var(--t-muted)]">{meta}</div> : null}
      {children}
    </div>
  );
}
