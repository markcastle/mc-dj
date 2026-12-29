import { APP_VERSION } from '../version';
import type { DiagnosticReport, ReportSections } from './types';

/** Assembles the exportable report from the sections gathered so far. */
export const buildReport = (sections: ReportSections, now: Date): DiagnosticReport => ({
  reportVersion: 1,
  createdAt: now.toISOString(),
  appVersion: APP_VERSION,
  sections,
});

/** The name the report is saved under, dated in UTC to match `createdAt`. */
export const reportFileName = (report: DiagnosticReport): string =>
  `mc-dj-diagnostic-report-${report.createdAt.slice(0, 10)}.json`;
