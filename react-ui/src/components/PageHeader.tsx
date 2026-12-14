import type { ReactNode } from 'react';

/** Shared page masthead: title, one-line description, optional right-hand meta. */
export default function PageHeader({
  title,
  description,
  meta,
}: {
  title: string;
  description: string;
  meta?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-tight text-kumo-strong">{title}</h1>
        <p className="mt-1 max-w-2xl text-[13px] text-kumo-subtle">{description}</p>
      </div>
      {meta}
    </div>
  );
}
