import { createReportDownloader } from './downloadReport';

/** Saves a report through the real browser. */
export const saveReportToDisk = createReportDownloader({ document, URL });
