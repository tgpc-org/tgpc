/**
 * Desktop results table: photo column with initials fallback, link-styled RPC
 * button, category pill, tinted status badge, sticky header inside a
 * fit-to-viewport card scroller.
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
  'inline-flex cursor-pointer items-center gap-1 rounded-md border-none bg-transparent py-1 text-left text-[0.6875rem] font-bold uppercase tracking-wider transition-colors hover:text-[var(--t-ink)]';
const TH_HEAD =
  'border-b border-[var(--t-border)] bg-[var(--t-card)] py-2.5 text-left text-[0.6875rem] font-bold uppercase tracking-wider text-[var(--t-muted)]';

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

/** Category colour as a dot; the hues themselves fail AA as small text. */
function categoryDot(cat: string): string {
  const c = CATEGORY_COLORS[cat as keyof typeof CATEGORY_COLORS];
  if (!c || c === '#111827') return 'var(--t-ink)';
  return c;
}

function StatusBadge({ status }: { status: string }) {
  const active = status === 'Active';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold"
      style={{
        background: active ? 'rgba(0,204,102,0.14)' : 'rgba(239,68,68,0.12)',
        color: 'var(--t-ink)',
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: active ? '#00cc66' : '#ef4444' }}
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
    <div className="card overflow-hidden">
      <div
        ref={ref}
        className="overflow-x-auto overflow-y-auto"
        style={maxHeight ? { maxHeight } : undefined}
      >
        <table className="w-full" style={{ tableLayout: 'auto' }}>
          <thead className="sticky top-0 z-10 bg-[var(--t-card)]">
            <tr>
              <th className="w-[56px] border-b border-[var(--t-border)] bg-[var(--t-card)] py-2.5 pl-4 text-left">
                <span className="sr-only">Photo</span>
              </th>
              <th aria-sort={ariaSort('registration_number')} className={`${TH_HEAD} pr-3`}>
                {headBtn('registration_number', 'RPC Number')}
              </th>
              <th aria-sort={ariaSort('name')} className={`${TH_HEAD} pr-3`}>
                {headBtn('name', 'Name')}
              </th>
              <th className={`${TH_HEAD} hidden pr-3 lg:table-cell`}>Father Name</th>
              <th className={`${TH_HEAD} hidden pr-3 xl:table-cell`}>Gender</th>
              <th aria-sort={ariaSort('category')} className={`${TH_HEAD} pr-3`}>
                {headBtn('category', 'Category')}
              </th>
              <th aria-sort={ariaSort('validity_date')} className={`${TH_HEAD} hidden pr-3 lg:table-cell`}>
                {headBtn('validity_date', 'Valid Till')}
              </th>
              <th
                aria-sort={ariaSort('status')}
                className="border-b border-[var(--t-border)] bg-[var(--t-card)] py-2.5 pr-5 text-right text-[0.6875rem] font-bold uppercase tracking-wider text-[var(--t-muted)]"
              >
                {headBtn('status', 'Status')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.registration_number}
                className="border-b border-[var(--t-border)] text-[0.875rem] text-[var(--t-ink-soft)] transition-colors last:border-b-0 hover:bg-[var(--t-hover)]"
                style={{ contentVisibility: 'auto', containIntrinsicSize: '60px' }}
              >
                <td className="py-2 pl-4 align-middle">
                  <div
                    className="relative flex h-12 w-10 items-center justify-center overflow-hidden rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] text-[0.7rem] font-semibold text-[var(--t-muted)]"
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
                      width={40}
                      height={48}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </div>
                </td>
                <td className="py-2.5 align-middle font-mono text-[0.8125rem] font-semibold text-[var(--t-link)]">
                  <button
                    type="button"
                    onClick={() => onOpen(r.registration_number)}
                    className="inline-flex min-h-6 cursor-pointer items-center rounded border-0 bg-transparent p-0 text-[var(--t-link)] hover:underline"
                    aria-label={`Open profile for ${r.registration_number}`}
                  >
                    {r.registration_number}
                  </button>
                </td>
                <td className="py-2.5 pr-3 align-middle font-semibold text-[var(--t-ink)]">{r.name}</td>
                <td className="hidden py-2.5 pr-3 align-middle lg:table-cell">{r.father_name || '—'}</td>
                <td className="hidden py-2.5 pr-3 align-middle xl:table-cell">{r.gender || '—'}</td>
                <td className="py-2.5 pr-3 align-middle">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.75rem] font-medium"
                    style={{
                      background: `color-mix(in srgb, ${categoryDot(r.category)} 13%, transparent)`,
                      color: 'var(--t-ink)',
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ background: categoryDot(r.category) }}
                      aria-hidden="true"
                    />
                    {r.category}
                  </span>
                </td>
                <td className="hidden py-2.5 pr-3 align-middle tabular-nums lg:table-cell">{r.validity_date || '—'}</td>
                <td className="py-2.5 pr-5 text-right align-middle">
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
    </div>
  );
}
