import { expect, it } from 'vitest';
import { APP_VERSION } from '../version';
import { buildReport, reportFileName } from './buildReport';

const now = new Date('2026-03-04T05:06:07.000Z');

it('builds a versioned report that survives JSON', () => {
  const sections = {
    midi: { status: 'pass', summary: 'Found', data: { ports: [1, null] } },
  } as const;
  const report = buildReport(sections, now);
  expect(report).toEqual({
    reportVersion: 1,
    createdAt: '2026-03-04T05:06:07.000Z',
    appVersion: APP_VERSION,
    sections,
  });
  expect(JSON.parse(JSON.stringify(report))).toEqual(report);
});

it('names the file after the report date', () => {
  expect(reportFileName(buildReport({}, now))).toBe('mc-dj-diagnostic-report-2026-03-04.json');
});
