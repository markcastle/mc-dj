// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { buildReport } from './buildReport';
import { createReportDownloader } from './downloadReport';

const report = buildReport({}, new Date('2026-03-04T05:06:07.000Z'));

afterEach(() => {
  vi.restoreAllMocks();
});

it('downloads the report as dated JSON and releases the object URL', async () => {
  const createObjectURL = vi.fn<(blob: Blob | MediaSource) => string>(() => 'blob:report');
  const revokeObjectURL = vi.fn();
  const clicked: { href: string; download: string }[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push({ href: this.href, download: this.download });
  });

  const result = createReportDownloader({ document, URL: { createObjectURL, revokeObjectURL } })(
    report,
  );

  const fileName = 'mc-dj-diagnostic-report-2026-03-04.json';
  expect(result).toEqual({ ok: true, value: fileName });
  expect(clicked).toEqual([{ href: 'blob:report', download: fileName }]);
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:report');
  const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
  expect(blob.type).toBe('application/json');
  expect(JSON.parse(await blob.text())).toEqual(report);
});

it('returns a typed error when the browser refuses', () => {
  const cause = new Error('no space');
  const createObjectURL = () => {
    throw cause;
  };
  const save = createReportDownloader({
    document,
    URL: { createObjectURL, revokeObjectURL: vi.fn() },
  });
  expect(save(report)).toEqual({
    ok: false,
    error: {
      kind: 'download-failed',
      message: 'The report could not be saved: no space',
      cause,
    },
  });
});
