import { appError, err, ok, type AppError, type Result } from '@mc-dj/core';

/** The three boxes, exactly as typed. */
export type RawFields = readonly [status: string, number: string, value: string];

export type RawMessageError = AppError<'notHex' | 'badStatus' | 'badData'>;

const parseByte = (text: string): number | null =>
  /^[0-9a-f]{1,2}$/i.test(text.trim()) ? Number.parseInt(text.trim(), 16) : null;

/** Message families with exactly two data bytes. The browser refuses others at this length. */
const THREE_BYTE_FAMILIES: readonly number[] = [0x80, 0x90, 0xa0, 0xb0, 0xe0];

/** Checks three hex bytes typed by hand and turns them into a message the browser will accept. */
export const parseRawMessage = (fields: RawFields): Result<Uint8Array, RawMessageError> => {
  const [status, number, value] = [
    parseByte(fields[0]),
    parseByte(fields[1]),
    parseByte(fields[2]),
  ];
  if (status === null || number === null || value === null) {
    return err(appError('notHex', 'Type one or two hex digits (0 to 9, A to F) in each box.'));
  }
  if (!THREE_BYTE_FAMILIES.includes(status & 0xf0)) {
    return err(
      appError('badStatus', 'The first byte must start with 8, 9, A, B or E, for example 96.'),
    );
  }
  if (number > 0x7f || value > 0x7f) {
    return err(appError('badData', 'The second and third bytes can be at most 7F.'));
  }
  return ok(Uint8Array.of(status, number, value));
};
