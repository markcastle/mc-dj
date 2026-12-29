import { appError, describeUnknown, err, ok, type AppError, type Result } from '@mc-dj/core';
import type { DownloadGlobals } from '../../report';

/** Saves text as a file and returns its name, or a readable reason why it could not. */
export type SaveText = (
  fileName: string,
  text: string,
) => Result<string, AppError<'download-failed'>>;

/** Creates a {@link SaveText} that hands the file to the browser as a download. */
export const createTextSaver =
  ({ document, URL }: DownloadGlobals): SaveText =>
  (fileName, text) => {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/x-ndjson' }));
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
      const message = `The recording could not be saved: ${describeUnknown(thrown)}`;
      return err(appError('download-failed', message, thrown));
    }
  };

/** The name a recording is saved under. Includes the time, as one session may need several. */
export const recordingFileName = (now: Date): string =>
  `mc-dj-midi-recording-${now.toISOString().slice(0, 19).replaceAll(':', '-')}.jsonl`;
