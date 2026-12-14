import { useEffect, useState } from 'react';
import { Badge, LayerCard, SkeletonLine, Table } from '@cloudflare/kumo';
import { ArrowUpRightIcon } from '@phosphor-icons/react';
import MobileCards from './MobileCards';
import ExportButtons from './ExportButtons';
import NoticePanel from './NoticePanel';
import { CATEGORY_LABELS, type PharmacistRecord } from '../data/records';
import { RESULT_PAGE_SIZE } from '../lib/searchLimits';
import type { ExportContext } from '../lib/exporters';

interface Props {
  rows: PharmacistRecord[];
  loading: boolean;
  error: boolean;
  query: string;
  /** True when the backend stopped at MAX_SEARCH_RESULTS — matches may exist beyond. */
  capped: boolean;
  /** True when a refiner or category is narrowing the list. */
  refined: boolean;
  /** What the CSV/PDF buttons serialise. */
  exportCtx: ExportContext;
  onOpen: (r: PharmacistRecord) => void;
  onRetry: () => void;
}

function LoadingRows() {
  return (
    <>
      {Array.from({ length: 7 }).map((_, i) => (
        <Table.Row key={i}>
          <Table.Cell>
            <SkeletonLine className="h-[14px] w-[86px]" />
          </Table.Cell>
          <Table.Cell>
            <SkeletonLine className="h-[14px] w-[164px]" />
          </Table.Cell>
          <Table.Cell className="hidden md:table-cell">
            <SkeletonLine className="h-[14px] w-[132px]" />
          </Table.Cell>
          <Table.Cell>
            <SkeletonLine className="h-[14px] w-[56px]" />
          </Table.Cell>
          <Table.Cell>
            <SkeletonLine className="h-[14px] w-[62px]" />
          </Table.Cell>
          <Table.Cell className="hidden sm:table-cell">
            <SkeletonLine className="h-[14px] w-[44px]" />
          </Table.Cell>
        </Table.Row>
      ))}
    </>
  );
}

export default function ResultsTable({ rows, loading, error, query, capped, refined, exportCtx, onOpen, onRetry }: Props) {
  // Mount one page at a time; a fresh result set starts back at page one.
  const [visible, setVisible] = useState(RESULT_PAGE_SIZE);
  useEffect(() => setVisible(RESULT_PAGE_SIZE), [rows]);

  const shown = rows.slice(0, visible);
  const remaining = rows.length - shown.length;
  return (
    <section className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="text-[13px] font-medium text-kumo-strong">Results</h2>
        <div className="ml-auto flex items-center gap-3">
          <p className="text-[11px] uppercase tracking-[0.08em] text-kumo-subtle">
            {loading ? (
              <span>Searching…</span>
            ) : error && rows.length === 0 ? (
              <span>Unavailable</span>
            ) : (
              <>
                <span className="sm:hidden">{rows.length.toLocaleString('en-IN')} matching</span>
                <span className="hidden sm:inline">Sorted by serial number</span>
              </>
            )}
          </p>
          {!error && <ExportButtons ctx={exportCtx} />}
        </div>
      </div>

      {error && rows.length === 0 && !loading ? (
        <NoticePanel
          title="Results unavailable"
          body="The registry could not be reached. Nothing was cached from an earlier visit."
          action={
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-[4px] border border-kumo-line bg-kumo-base px-2.5 py-1 text-[12px] font-medium text-kumo-strong hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
            >
              Retry
            </button>
          }
        />
      ) : !loading && rows.length === 0 ? (
        <NoticePanel
          title={
            query
              ? `No registrations match “${query}”`
              : refined
                ? 'No registrations match these filters'
                : 'No registrations to show'
          }
          body={
            refined
              ? 'Loosen a refiner, clear the category filter, or try a shorter query.'
              : 'Try a shorter name, a registration number such as TS000687, or clear the category filter.'
          }
        />
      ) : (
        <>
          <MobileCards rows={shown} loading={loading} onOpen={onOpen} />
          <LayerCard className="hidden overflow-hidden p-0 md:block">
          <Table>
            <Table.Header variant="compact">
              <Table.Row>
                <Table.Head className="w-[132px]">Reg. number</Table.Head>
                <Table.Head>Name</Table.Head>
                <Table.Head className="hidden md:table-cell">Father name</Table.Head>
                <Table.Head className="w-[104px]">Category</Table.Head>
                <Table.Head className="w-[96px]">Status</Table.Head>
                <Table.Head className="hidden w-[92px] text-right sm:table-cell">
                  Serial
                </Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {loading ? (
                <LoadingRows />
              ) : (
                shown.map((r) => (
                  <Table.Row
                    key={r.registration_number}
                    className="cursor-pointer focus-within:bg-kumo-tint hover:bg-kumo-tint"
                  >
                    <Table.Cell className="font-mono text-[12px] tabular-nums text-kumo-default">
                      <button
                        type="button"
                        onClick={() => onOpen(r)}
                        className="inline-flex items-center gap-1 text-left hover:underline"
                      >
                        {r.registration_number}
                        <ArrowUpRightIcon size={11} className="text-kumo-subtle" />
                      </button>
                    </Table.Cell>
                    <Table.Cell className="text-[13px] font-medium text-kumo-strong">
                      {r.name}
                    </Table.Cell>
                    <Table.Cell className="hidden text-[13px] text-kumo-subtle md:table-cell">
                      {r.father_name ?? '—'}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge variant="outline">{CATEGORY_LABELS[r.category]}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge
                        variant={r.status === 'Active' ? 'success' : 'error'}
                        appearance="dot"
                      >
                        {r.status}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell className="hidden text-right font-mono text-[12px] tabular-nums text-kumo-subtle sm:table-cell">
                      {r.serial_number.toLocaleString('en-IN')}
                    </Table.Cell>
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
          </LayerCard>
        </>
      )}

      {!loading && rows.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] tabular-nums text-kumo-subtle">
            {capped && remaining === 0
              ? `First ${rows.length} matches shown — narrow your search`
              : `Showing ${shown.length} of ${rows.length}`}
          </p>
          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setVisible((v) => v + RESULT_PAGE_SIZE)}
              className="rounded-full bg-kumo-fill px-4 py-2 text-[12px] font-medium text-kumo-strong transition-colors hover:bg-kumo-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus"
            >
              Load more · {remaining.toLocaleString('en-IN')} remaining
            </button>
          )}
        </div>
      )}
    </section>
  );
}
