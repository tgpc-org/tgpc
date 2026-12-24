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
        aria-label="Export CSV"
        title="Export CSV"
        className="btn btn-outline w-11 px-0 sm:w-auto sm:px-[0.9rem]"
      >
        <DownloadSimpleIcon size={15} aria-hidden="true" />
        <span className="hidden sm:inline">Export CSV</span>
      </button>
      <button
        type="button"
        onClick={() => void onPdf()}
        disabled={empty || busy}
        aria-busy={busy}
        aria-label="Export PDF"
        title="Export PDF"
        className="btn btn-outline w-11 px-0 sm:w-auto sm:px-[0.9rem]"
      >
        <FilePdfIcon size={15} aria-hidden="true" />
        <span className="hidden sm:inline">{busy ? 'Preparing…' : 'Export PDF'}</span>
      </button>
    </>
  );
}
