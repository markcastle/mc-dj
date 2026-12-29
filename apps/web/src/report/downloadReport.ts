import { appError, describeUnknown, err, ok, type AppError, type Result } from '@mc-dj/core';
import { reportFileName } from './buildReport';
import type { DiagnosticReport } from './types';

/** The parts of the browser needed to save a file. */
export interface DownloadGlobals {
  readonly document: Document;
  readonly URL: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
}

/** Saves a report and returns the file name, or a readable reason why it could not. */
export type SaveReport = (report: DiagnosticReport) => Result<string, AppError<'download-failed'>>;

/** Creates a {@link SaveReport} that hands the report to the browser as a JSON download. */
export const createReportDownloader =
  ({ document, URL }: DownloadGlobals): SaveReport =>
  (report) => {
    try {
      const fileName = reportFileName(report);
      const json = JSON.stringify(report, null, 2);
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
      } finally {
        URL.revokeObjectURL(url);
      }
      return ok(fileName);
    } catch (thrown) {
      return err(
        appError(
          'download-failed',
          `The report could not be saved: ${describeUnknown(thrown)}`,
          thrown,
        ),
      );
    }
  };
