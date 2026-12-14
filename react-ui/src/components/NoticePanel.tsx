import type { ReactNode } from 'react';

/** Blueprint-grid notice block: the empty and unavailable states on every page. */
export default function NoticePanel({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="blueprint-grid grid place-items-center rounded-[6px] border border-kumo-hairline py-16">
      <div className="mx-4 max-w-md bg-kumo-base px-4 py-3 text-center">
        {icon && <div className="mb-2 flex justify-center text-kumo-subtle">{icon}</div>}
        <p className="text-[13px] font-medium text-kumo-strong">{title}</p>
        <p className="mt-1 text-[12px] text-kumo-subtle">{body}</p>
        {action}
      </div>
    </div>
  );
}
