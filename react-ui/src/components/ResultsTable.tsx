/**
 * Desktop results table — a port of the live `ResultsTable.svelte`: 52px
 * photo column with initials fallback, link-styled RPC button, category
 * dot, tinted status pill, sticky header inside a fit-to-viewport scroller.
 */
import { CATEGORY_COLORS } from '../lib/colors';
import type { PharmacistRecord } from '../lib/types';
import type { SortKey } from '../lib/query';
import { useFitToViewport } from '../lib/fitToViewport';

type ColumnKey = Exclude<SortKey, 'rank'>;

interface Props {
  rows: PharmacistRecord[];
  sort: SortKey;
  dir: 'asc' | 'desc';
  onSort: (key: ColumnKey) => void;
  onOpen: (reg: string) => void;
}

const TH_BTN =
  'inline-flex cursor-pointer items-center gap-1 border-none bg-transparent py-1 -my-1 text-left text-[0.7rem] font-semibold uppercase tracking-wider transition-colors';
const TH_HEAD =
  'border-b-2 border-[var(--t-border)] py-2 text-left text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]';

function initials(name: string | null | undefined): string {
  if (!name) return '—';
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || '—'
  );
}

/** Category colour as a dot: the hues themselves fail AA as small text. */
function categoryDot(cat: string): string {
  const c = CATEGORY_COLORS[cat as keyof typeof CATEGORY_COLORS];
  if (!c || c === '#111827') return 'var(--t-ink)';
  return c;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider"
      style={{
        background: status === 'Active' ? 'rgba(0,204,102,0.14)' : 'rgba(239,68,68,0.12)',
        color: 'var(--t-ink)',
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: status === 'Active' ? '#00cc66' : '#ef4444' }}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}

export default function ResultsTable({ rows, sort, dir, onSort, onOpen }: Props) {
  const { ref, maxHeight } = useFitToViewport<HTMLDivElement>();

  const ariaSort = (key: ColumnKey): 'ascending' | 'descending' | 'none' =>
    sort !== key ? 'none' : dir === 'asc' ? 'ascending' : 'descending';
  const sortGlyph = (key: ColumnKey) => (sort !== key ? '↕' : dir === 'asc' ? '↑' : '↓');

  const headBtn = (key: ColumnKey, label: string) => (
    <button type="button" className={TH_BTN} style={{ color: 'inherit' }} onClick={() => onSort(key)}>
      {label} <span aria-hidden="true">{sortGlyph(key)}</span>
    </button>
  );

  return (
    <div
      ref={ref}
      className="overflow-x-auto overflow-y-auto"
      style={maxHeight ? { maxHeight } : undefined}
    >
      <table className="w-full" style={{ tableLayout: 'auto' }}>
        <thead className="sticky top-0 z-10 bg-[var(--t-bg)]">
          <tr>
            <th className="w-[52px] border-b-2 border-[var(--t-border)] py-2 text-left">
              <span className="sr-only">Photo</span>
            </th>
            <th aria-sort={ariaSort('registration_number')} className={TH_HEAD}>
              {headBtn('registration_number', 'RPC Number')}
            </th>
            <th aria-sort={ariaSort('name')} className={TH_HEAD}>
              {headBtn('name', 'Name')}
            </th>
            <th className={`${TH_HEAD} hidden lg:table-cell`}>Father Name</th>
            <th className={`${TH_HEAD} hidden xl:table-cell`}>Gender</th>
            <th aria-sort={ariaSort('category')} className={TH_HEAD}>
              {headBtn('category', 'Category')}
            </th>
            <th aria-sort={ariaSort('validity_date')} className={`${TH_HEAD} hidden lg:table-cell`}>
              {headBtn('validity_date', 'Valid Till')}
            </th>
            <th
              aria-sort={ariaSort('status')}
              className="border-b-2 border-[var(--t-border)] py-2 pr-6 text-right text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--t-muted)]"
            >
              {headBtn('status', 'Status')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.registration_number}
              className="border-b border-[var(--t-surface)] text-[0.875rem] text-[var(--t-ink-soft)] transition-colors hover:bg-[var(--t-surface-3)]"
              style={{ contentVisibility: 'auto', containIntrinsicSize: '56px' }}
            >
              <td className="py-1.5 align-top">
                <div
                  className="relative flex h-11 w-9 items-center justify-center rounded bg-[var(--t-surface)] text-[0.7rem] font-semibold text-[var(--t-muted)]"
                  aria-hidden="true"
                >
                  {initials(r.name)}
                  <img
                    src={
                      r.photo_sig
                        ? `/api/photo/${r.registration_number}?sig=${r.photo_sig}`
                        : `/api/photo/${r.registration_number}`
                    }
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width={36}
                    height={44}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="absolute inset-0 h-full w-full rounded object-cover"
                  />
                </div>
              </td>
              <td className="py-2.5 align-top font-semibold text-[var(--t-link)]">
                <button
                  type="button"
                  onClick={() => onOpen(r.registration_number)}
                  className="inline-flex min-h-6 cursor-pointer items-center border-0 bg-transparent p-0 tabular-nums hover:underline"
                  aria-label={`Open profile for ${r.registration_number}`}
                >
                  {r.registration_number}
                </button>
              </td>
              <td className="py-2.5 align-top" style={{ color: 'var(--t-ink)' }}>
                {r.name}
              </td>
              <td className="hidden py-2.5 align-top lg:table-cell">{r.father_name || '—'}</td>
              <td className="hidden py-2.5 align-top xl:table-cell">{r.gender || '—'}</td>
              <td className="py-2.5 align-top">
                <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--t-ink)' }}>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: categoryDot(r.category) }}
                    aria-hidden="true"
                  />
                  {r.category}
                </span>
              </td>
              <td className="hidden py-2.5 align-top tabular-nums lg:table-cell">{r.validity_date || '—'}</td>
              <td className="py-2.5 pr-6 text-right align-top">
                {r.status ? (
                  <StatusBadge status={r.status} />
                ) : (
                  <span className="text-[var(--t-ink-soft)]">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
