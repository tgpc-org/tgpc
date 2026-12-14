import type { ReactNode } from 'react';
import { InfoIcon, WarningIcon, type Icon as PhosphorIcon } from '@phosphor-icons/react';

export type BannerTone = 'info' | 'caution' | 'danger';

const TONE: Record<BannerTone, { surface: string; icon: string; Icon: PhosphorIcon }> = {
  /* Brand hues are fills/icons; the text inside stays ink so it clears AA. */
  info: { surface: 'bg-tgpc-blue-tint', icon: 'text-tgpc-blue', Icon: InfoIcon },
  caution: { surface: 'bg-tgpc-grey-tint', icon: 'text-tgpc-grey', Icon: WarningIcon },
  danger: { surface: 'bg-tgpc-red-tint', icon: 'text-tgpc-red', Icon: WarningIcon },
};

interface Props {
  tone: BannerTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  icon?: PhosphorIcon;
}

export default function Banner({ tone, title, children, action, icon }: Props) {
  const { surface, icon: iconClass, Icon } = TONE[tone];
  const Mark = icon ?? Icon;

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 border-b border-kumo-hairline px-4 py-2.5 ${surface}`}
    >
      <Mark size={15} weight="fill" className={`mt-0.5 shrink-0 ${iconClass}`} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-kumo-strong">{title}</p>
        {children ? (
          <p className="mt-0.5 text-[12px] leading-5 text-kumo-default">{children}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}

/** Small hairline retry button, shared by the banner states. */
export function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[4px] border border-kumo-line bg-kumo-base px-2.5 py-1 text-[12px] font-medium text-kumo-strong transition-colors hover:bg-kumo-base/70 hover:border-kumo-strong/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
    >
      Retry
    </button>
  );
}
