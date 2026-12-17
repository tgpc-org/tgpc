/**
 * CSV / PDF export buttons for the current result set. The PDF loads jsPDF on
 * demand so the homepage bundle pays nothing until export is clicked.
 */
import { useState } from 'react';
import { DownloadSimpleIcon, FilePdfIcon } from '@phosphor-icons/react';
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
        <span role="status" className="text-xs" style={{ color: 'var(--t-muted)' }}>
          {error}
        </span>
      )}
      <button
        type="button"
        onClick={onCsv}
        disabled={empty || busy}
        className="btn btn-success-soft"
      >
        <DownloadSimpleIcon size={15} aria-hidden="true" />
        Export CSV
      </button>
      <button
        type="button"
        onClick={() => void onPdf()}
        disabled={empty || busy}
        aria-busy={busy}
        className="btn btn-danger-soft"
      >
        <FilePdfIcon size={15} aria-hidden="true" />
        {busy ? 'Preparing…' : 'Export PDF'}
      </button>
    </>
  );
}
