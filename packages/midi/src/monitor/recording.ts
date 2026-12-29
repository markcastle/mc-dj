import { appError, err, ok, type AppError, type Result } from '@mc-dj/core';
import { z } from 'zod';
import type { RawMidi } from '../types';

/** Says which line of a recording could not be read. */
export interface RecordingError extends AppError<'invalidRecording'> {
  /** Counts from 1, as a text editor does. */
  readonly line: number;
}

const recordedMessage = z.object({
  t: z.number(),
  b: z.array(z.int().min(0).max(255)),
});

const parseLine = (line: string): Result<RawMidi, unknown> => {
  try {
    const { t, b } = recordedMessage.parse(JSON.parse(line));
    return ok({ timeMs: t, bytes: Uint8Array.from(b) });
  } catch (thrown) {
    return err(thrown);
  }
};

/**
 * Turns captured messages into text that can be saved and replayed later, one
 * `{"t":1200.5,"b":[145,7,127]}` per line.
 *
 * Recordings from real hardware become test fixtures, so the format is plain
 * enough to read in a diff and to trim by hand.
 */
export const serialiseRecording = (messages: readonly RawMidi[]): string =>
  messages
    .map(({ timeMs, bytes }) => `${JSON.stringify({ t: timeMs, b: Array.from(bytes) })}\n`)
    .join('');

/**
 * Reads text written by {@link serialiseRecording}.
 *
 * Blank lines are skipped. The first line that is not a valid message stops the
 * read and is named in the error: a partly read fixture would make tests misleading.
 */
export const parseRecording = (text: string): Result<readonly RawMidi[], RecordingError> => {
  const messages: RawMidi[] = [];
  for (const [index, line] of text.split('\n').entries()) {
    if (line.trim() === '') continue;
    const parsed = parseLine(line);
    if (!parsed.ok) {
      const lineNumber = index + 1;
      const message = `Line ${lineNumber} of the recording is not a valid MIDI message.`;
      return err({ ...appError('invalidRecording', message, parsed.error), line: lineNumber });
    }
    messages.push(parsed.value);
  }
  return ok(messages);
};
