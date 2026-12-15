/**
 * CSV / PDF export buttons for the current result set — same two exports,
 * same placement and styling as the live page (tinted fills, ink text,
 * uppercase labels in the result header row). The PDF loads jsPDF on demand
 * so the homepage bundle pays nothing.
 */
import { useState } from 'react';
import { exportCSV, exportPDF, type ExportContext } from '../lib/exporters';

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
    <>
      {error && (
        <span role="status" className="text-[0.7rem]" style={{ color: 'var(--t-muted)' }}>
          {error}
        </span>
      )}
      <button
        type="button"
        onClick={onCsv}
        disabled={empty || busy}
        className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border-none px-2.5 py-1.5 text-[0.7rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45"
        style={{ background: 'rgba(0,204,102,0.14)', color: 'var(--t-ink)' }}
      >
        EXPORT CSV
      </button>
      <button
        type="button"
        onClick={() => void onPdf()}
        disabled={empty || busy}
        aria-busy={busy}
        className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border-none px-2.5 py-1.5 text-[0.7rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45"
        style={{ background: 'rgba(239,68,68,0.12)', color: 'var(--t-ink)' }}
      >
        EXPORT PDF
      </button>
    </>
  );
}
