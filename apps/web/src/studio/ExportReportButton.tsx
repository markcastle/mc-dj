import { useState } from 'react';
import { buildReport, useReportStore, type SaveReport } from '../report';
import { Button } from '../ui';

export interface ExportReportButtonProps {
  readonly saveReport: SaveReport;
}

/** Saves everything found so far as a JSON file, and says how that went. */
export function ExportReportButton({ saveReport }: ExportReportButtonProps) {
  const sections = useReportStore((state) => state.sections);
  const [message, setMessage] = useState('');

  const exportReport = () => {
    const result = saveReport(buildReport(sections, new Date()));
    setMessage(result.ok ? `Saved ${result.value}` : result.error.message);
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
      <p role="status" aria-label="Export result" className="text-sm text-muted">
        {message}
      </p>
      <Button variant="primary" onClick={exportReport}>
        Export report
      </Button>
    </div>
  );
}
