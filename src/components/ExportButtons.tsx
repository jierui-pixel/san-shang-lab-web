import { useState } from 'react';
import { FileDown, ImageDown, LoaderCircle } from 'lucide-react';
import type { ReportModel } from '../lib/reportDraw';
import { exportLongImage, exportReportPdf } from '../lib/reportExport';

export default function ExportButtons({ model, fileName }: { model: ReportModel; fileName: string }) {
  const [busy, setBusy] = useState<'image' | 'pdf' | null>(null);
  const [error, setError] = useState('');

  const run = async (kind: 'image' | 'pdf') => {
    if (busy) return;
    setBusy(kind);
    setError('');
    try {
      if (kind === 'image') await exportLongImage(model, fileName);
      else await exportReportPdf(model, fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出失败，请重试。');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="export-actions">
      <button className="btn btn-primary btn-sm" onClick={() => run('image')} disabled={!!busy}>
        {busy === 'image' ? <LoaderCircle size={15} className="spin" /> : <ImageDown size={15} />}
        {busy === 'image' ? '生成中…' : '导出长图'}
      </button>
      <button className="btn btn-primary btn-sm" onClick={() => run('pdf')} disabled={!!busy}>
        {busy === 'pdf' ? <LoaderCircle size={15} className="spin" /> : <FileDown size={15} />}
        {busy === 'pdf' ? '生成中…' : '导出 PDF'}
      </button>
      {error && <span className="export-error" role="alert">{error}</span>}
    </div>
  );
}
