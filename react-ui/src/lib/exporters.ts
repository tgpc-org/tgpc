/**
 * CSV/PDF export of the visible result set. Ported from
 * `../../ui/src/lib/exporters.ts`, including its hardening: raw query/refiner
 * text must not be able to split `#`-comment rows (CR/LF), CSV cells starting
 * with a formula character get a `'` prefix so spreadsheets treat them as text,
 * and filenames are flattened.
 *
 * jsPDF + autotable (~650 KB) load on first PDF export only, so the initial
 * bundle is unaffected.
 */
import { CATEGORY_COLORS } from './colors';
import type { PharmacistRecord } from '../data/records';

export type ExportRow = Pick<
  PharmacistRecord,
  'registration_number' | 'name' | 'father_name' | 'gender' | 'category' | 'validity_date' | 'status'
>;

export interface ExportContext {
  /** Rows actually exported (already capped at MAX_SEARCH_RESULTS). */
  rows: ExportRow[];
  filteredCount: number;
  totalCount: number;
  isFiltered: boolean;
  query: string;
  /** Prebuilt "Key: value" strings describing the active filters. */
  filters: string[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FORMULA_CHARS = ['=', '+', '-', '@', '\t', '\r'];

function fmtDate(d: Date): string {
  return `${DAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function fileDateStr(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${d.getFullYear()}`;
}

function cleanHeader(s: string): string {
  return s.replace(/[\r\n]+/g, ' ');
}

export function safeFilename(s: string): string {
  const flat = s
    .replace(/[\r\n]+/g, ' ')
    .replace(/[/\\?%*:|"< >]/g, '')
    .trim();
  return (flat || 'all').slice(0, 60);
}

function csvCell(value: unknown): string {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  const prefix = FORMULA_CHARS.includes(str.trimStart().charAt(0)) ? "'" : '';
  return `"${prefix}${escaped}"`;
}

const HEADER = ['RPC NUMBER', 'NAME', 'FATHER NAME', 'GENDER', 'CATEGORY', 'VALID TILL', 'STATUS'];

/** Pure CSV builder (no DOM) — exportCSV downloads what this returns. */
export function buildCsv(ctx: ExportContext, now = new Date()): string {
  const kw = cleanHeader(ctx.query.trim() || '(all)');
  const countLine = `# Results: ${ctx.filteredCount.toLocaleString()} of ${ctx.totalCount.toLocaleString()}${ctx.isFiltered ? ' (filtered)' : ''}`;
  const filterLine = ctx.filters.length ? `# Filters: ${ctx.filters.join(' | ')}` : '# Filters: none';
  const rows = ctx.rows.map((r) => [
    csvCell(r.registration_number),
    csvCell(r.name),
    csvCell(r.father_name),
    csvCell(r.gender),
    csvCell(r.category),
    csvCell(r.validity_date),
    csvCell(r.status),
  ]);
  const combined = `${countLine} | ${filterLine.replace('# Filters:', 'Filters:')}`;
  return [
    `# TGPC RPh Index - Search: ${kw} - ${fmtDate(now)}`,
    combined,
    HEADER.join(','),
    ...rows.map((r) => r.join(',')),
  ].join('\n');
}

function download(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

export function exportCSV(ctx: ExportContext): void {
  if (ctx.rows.length === 0) return;
  const csv = buildCsv(ctx);
  download(
    new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
    `TGPC-RPH-SEARCH-${safeFilename(ctx.query.trim())}-${fileDateStr(new Date())}.csv`
  );
}

/** Brand-derived category colours as PDF-ready RGB triples. */
const CATEGORY_RGB: Record<string, [number, number, number]> = Object.fromEntries(
  Object.entries(CATEGORY_COLORS).map(([k, hex]) => [
    k,
    [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)] as [
      number,
      number,
      number,
    ],
  ])
);

export async function exportPDF(ctx: ExportContext): Promise<void> {
  if (ctx.rows.length === 0) return;
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ format: 'a4', unit: 'mm' });
  const now = new Date();
  const kw = cleanHeader(ctx.query.trim() || '(all)');
  const title = `TGPC RPh Index - Search: ${kw} - ${fmtDate(now)}`;
  const countLine = `Results: ${ctx.filteredCount.toLocaleString()} of ${ctx.totalCount.toLocaleString()}${ctx.isFiltered ? ' (filtered)' : ''}`;
  const filterLine = ctx.filters.length ? `Filters: ${ctx.filters.join(' | ')}` : 'Filters: none';
  const body = ctx.rows.map((r) => [
    r.registration_number,
    r.name,
    r.father_name || '—',
    r.gender || '—',
    r.category,
    r.validity_date || '—',
    r.status || '—',
  ]);

  autoTable(doc, {
    startY: 18,
    head: [HEADER],
    body,
    theme: 'striped',
    headStyles: { fillColor: [0, 204, 102], textColor: [17, 24, 39], fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { fontSize: 8, cellPadding: 2 },
    alternateRowStyles: { fillColor: [244, 244, 245] },
    margin: { top: 16, left: 10, right: 10, bottom: 12 },
    tableWidth: 'auto',
    didParseCell: (data: { section: string; column: { index: number }; cell: { raw: unknown; styles: { textColor?: unknown } } }) => {
      if (data.section === 'body' && data.column.index === 4) {
        const rgb = CATEGORY_RGB[String(data.cell.raw)];
        if (rgb) data.cell.styles.textColor = rgb;
      }
    },
    didDrawPage: () => {
      doc.setFontSize(11);
      doc.setTextColor(17, 24, 39); // #111827 ink — brand green fails as text
      doc.text(title, 10, 10);
      doc.setFontSize(7);
      doc.setTextColor(107, 114, 128); // #6b7280 muted
      doc.text(`${countLine} | ${filterLine}`, 10, 14);
    },
  });

  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175); // #9ca3af grey
    const h = doc.internal.pageSize.height;
    doc.text('TGPC RPh Index - Open-Source Pharmacist Data', 10, h - 10);
    doc.text('tgpc.pages.dev', doc.internal.pageSize.width / 2, h - 10, { align: 'center' });
    doc.text(`Page ${i} / ${total}`, doc.internal.pageSize.width - 10, h - 10, { align: 'right' });
  }
  doc.save(`TGPC-RPH-SEARCH-${safeFilename(ctx.query.trim())}-${fileDateStr(now)}.pdf`);
}
