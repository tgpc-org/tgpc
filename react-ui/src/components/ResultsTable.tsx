/**
 * Desktop results table: photo with initials fallback, monospace RPC link,
 * category and status badges, sticky header inside a rounded table shell.
 */
import { CATEGORY_COLORS } from '../lib/colors';
import type { PharmacistRecord } from '../lib/types';
import type { SortKey } from '../lib/query';

type ColumnKey = Exclude<SortKey, 'rank'>;

interface Props {
  rows: PharmacistRecord[];
  sort: SortKey;
  dir: 'asc' | 'desc';
  onSort: (key: ColumnKey) => void;
  onOpen: (reg: string) => void;
}

const TH_BTN =
  'inline-flex cursor-pointer items-center gap-1 rounded-md border-none bg-transparent py-1 text-left text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-[var(--t-muted)] transition-colors hover:text-[var(--t-ink)]';
const TH_HEAD =
  'border-b border-[var(--t-border)] bg-[var(--t-card)] px-3 py-2.5 text-left text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-[var(--t-muted)]';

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

function categoryColor(cat: string): string {
  const c = CATEGORY_COLORS[cat as keyof typeof CATEGORY_COLORS];
  if (!c || c === '#111827') return 'var(--t-ink)';
  return c;
}

function StatusBadge({ status }: { status: string }) {
  const active = status === 'Active';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold"
      style={{
        background: active ? 'var(--t-primary-soft)' : 'var(--t-danger-soft)',
        borderColor: active ? 'var(--t-primary-border)' : 'var(--t-danger-border)',
        color: 'var(--t-ink)',
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: active ? 'var(--t-primary)' : 'var(--t-danger)' }}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}

export default function ResultsTable({ rows, sort, dir, onSort, onOpen }: Props) {
  const ariaSort = (key: ColumnKey): 'ascending' | 'descending' | 'none' =>
    sort !== key ? 'none' : dir === 'asc' ? 'ascending' : 'descending';
  const sortGlyph = (key: ColumnKey) => (sort !== key ? '↕' : dir === 'asc' ? '↑' : '↓');

  const headBtn = (key: ColumnKey, label: string) => (
    <button type="button" className={TH_BTN} onClick={() => onSort(key)}>
      {label}
      <span aria-hidden="true" className="text-[0.7rem] opacity-70">
        {sortGlyph(key)}
      </span>
    </button>
  );

  return (
    <div className="table-shell animate-fade-up">
      <table className="w-full" style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
        <thead>
          <tr>
            <th className={`${TH_HEAD} sticky top-[65px] z-20 w-[60px] pl-4`}>
              <span className="sr-only">Photo</span>
            </th>
            <th aria-sort={ariaSort('registration_number')} className={`${TH_HEAD} sticky top-[65px] z-20`}>
              {headBtn('registration_number', 'RPC Number')}
            </th>
            <th aria-sort={ariaSort('name')} className={`${TH_HEAD} sticky top-[65px] z-20`}>
              {headBtn('name', 'Name')}
            </th>
            <th className={`${TH_HEAD} sticky top-[65px] z-20 hidden lg:table-cell`}>Father Name</th>
            <th className={`${TH_HEAD} sticky top-[65px] z-20 hidden xl:table-cell`}>Gender</th>
            <th aria-sort={ariaSort('category')} className={`${TH_HEAD} sticky top-[65px] z-20`}>
              {headBtn('category', 'Category')}
            </th>
            <th aria-sort={ariaSort('validity_date')} className={`${TH_HEAD} sticky top-[65px] z-20 hidden lg:table-cell`}>
              {headBtn('validity_date', 'Valid Till')}
            </th>
            <th
              aria-sort={ariaSort('status')}
              className={`${TH_HEAD} sticky top-[65px] z-20 pr-5 text-right`}
            >
              {headBtn('status', 'Status')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.registration_number}
              className="group border-b border-[var(--t-border)] text-[0.875rem] transition-colors last:border-b-0 hover:bg-[var(--t-surface-2)]"
              style={{ contentVisibility: 'auto', containIntrinsicSize: '64px' }}
            >
              <td className="py-2.5 pl-4 align-middle">
                <div
                  className="relative flex h-12 w-10 items-center justify-center overflow-hidden rounded-lg border border-[var(--t-border)] text-[0.7rem] font-semibold text-[var(--t-muted)]"
                  style={{
                    background: 'linear-gradient(145deg, var(--t-surface) 0%, var(--t-card) 100%)',
                  }}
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
              <td className="py-2.5 pr-3 align-middle">
                <button
                  type="button"
                  onClick={() => onOpen(r.registration_number)}
                  className="inline-flex min-h-6 cursor-pointer items-center rounded border-0 bg-transparent p-0 font-mono text-[0.75rem] font-semibold tabular-nums text-[var(--t-link)] hover:underline"
                  aria-label={`Open profile for ${r.registration_number}`}
                >
                  {r.registration_number}
                </button>
              </td>
              <td className="px-3 py-2.5 align-middle font-semibold text-[var(--t-ink)]">{r.name}</td>
              <td className="hidden px-3 py-2.5 align-middle text-[var(--t-muted)] lg:table-cell">
                {r.father_name || '—'}
              </td>
              <td className="hidden px-3 py-2.5 align-middle text-[var(--t-muted)] xl:table-cell">
                {r.gender || '—'}
              </td>
              <td className="px-3 py-2.5 align-middle">
                <span className="inline-flex items-center gap-1.5 text-[0.78rem] font-medium text-[var(--t-ink-soft)]">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: categoryColor(r.category) }}
                    aria-hidden="true"
                  />
                  {r.category}
                </span>
              </td>
              <td className="hidden px-3 py-2.5 align-middle font-mono text-[0.75rem] tabular-nums text-[var(--t-muted)] lg:table-cell">
                {r.validity_date || '—'}
              </td>
              <td className="py-2.5 pl-3 pr-5 text-right align-middle">
                {r.status ? (
                  <StatusBadge status={r.status} />
                ) : (
                  <span className="text-[var(--t-muted)]">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
