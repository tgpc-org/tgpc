import { Badge, SkeletonLine } from '@cloudflare/kumo';
import { CaretRightIcon } from '@phosphor-icons/react';
import { CATEGORY_LABELS, type PharmacistRecord } from '../lib/types';

interface Props {
  rows: PharmacistRecord[];
  loading: boolean;
  onOpen: (r: PharmacistRecord) => void;
}

function LoadingCards() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <li key={i} className="px-3.5 py-3">
          <SkeletonLine className="h-[15px] w-[150px]" />
          <div className="mt-2">
            <SkeletonLine className="h-[12px] w-[96px]" />
          </div>
        </li>
      ))}
    </>
  );
}

export default function MobileCards({ rows, loading, onOpen }: Props) {
  return (
    <ul className="divide-y divide-kumo-hairline overflow-hidden rounded-[6px] border border-kumo-hairline bg-kumo-base md:hidden">
      {loading ? (
        <LoadingCards />
      ) : (
        rows.map((r) => (
          <li key={r.registration_number}>
            <button
              type="button"
              onClick={() => onOpen(r)}
              className="flex min-h-[56px] w-full items-center gap-2 px-3.5 py-2.5 text-left transition-colors active:bg-kumo-tint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-kumo-focus"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-medium text-kumo-strong">
                    {r.name}
                  </span>
                  <span className="shrink-0">
                    <Badge variant={r.status === 'Active' ? 'success' : 'error'} appearance="dot">
                      {r.status ?? 'Unknown'}
                    </Badge>
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-kumo-subtle">
                    {r.registration_number}
                  </span>
                  <Badge variant="outline">{CATEGORY_LABELS[r.category]}</Badge>
                  {typeof r.serial_number === 'number' && (
                    <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums text-kumo-subtle">
                      #{r.serial_number.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              </div>
              <CaretRightIcon size={13} className="shrink-0 text-kumo-subtle" />
            </button>
          </li>
        ))
      )}
    </ul>
  );
}
