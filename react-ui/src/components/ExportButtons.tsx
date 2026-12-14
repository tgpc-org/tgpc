/**
 * CSV / PDF export for the current result set.
 *
 * Same two exports as the live page, in the dense idiom: 28px controls, tinted
 * fills with ink text (white-on-brand would fail contrast), and a PDF that
 * loads jsPDF on demand so the homepage bundle pays nothing.
 */
import { useState } from 'react';
import { FileCsvIcon, FilePdfIcon } from '@phosphor-icons/react';
import { exportCSV, exportPDF, type ExportContext } from '../lib/exporters';

const BASE =
  'flex h-7 items-center gap-1 rounded-[4px] border border-transparent px-2 text-[11px] font-medium text-kumo-strong transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kumo-focus';

export default function ExportButtons({ ctx }: { ctx: ExportContext }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const empty = ctx.rows.length === 0;

  const onCsv = () => {
    setError(null);
    try {
      exportCSV(ctx);
    } catch {
      setError('CSV export failed');
    }
  };

  const onPdf = async () => {
    setBusy(true);
    setError(null);
    try {
      await exportPDF(ctx);
    } catch {
      setError('PDF export failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      {error && (
        <span role="status" className="text-[11px] text-kumo-subtle">
          {error}
        </span>
      )}
      <button
        type="button"
        onClick={onCsv}
        disabled={empty || busy}
        className={`${BASE} bg-tgpc-green-tint hover:border-tgpc-green/40`}
      >
        <FileCsvIcon size={12} />
        CSV
      </button>
      <button
        type="button"
        onClick={() => void onPdf()}
        disabled={empty || busy}
        aria-busy={busy}
        className={`${BASE} bg-tgpc-red-tint hover:border-tgpc-red/40`}
      >
        <FilePdfIcon size={12} />
        {busy ? 'PDF…' : 'PDF'}
      </button>
    </div>
  );
}
