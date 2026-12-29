/** Which half of a 14-bit value a message carries: the coarse MSB or the fine LSB. */
export type Half = 'msb' | 'lsb';

/**
 * How long a half may wait for its partner. The two halves of one movement leave the
 * controller back to back, so a longer gap means the partner was lost or never sent.
 */
export const PAIR_WINDOW_MS = 10;

const MAX_14_BIT = 0x3fff;

/**
 * Joins the two 7-bit halves of one high-resolution fader.
 *
 * The first half is held until its partner arrives. Using it straight away with the old
 * partner would make the value jump briefly by up to 0.8%, which is audible on a tempo
 * fader. Holding also makes the result independent of which half comes first.
 *
 * If the same half arrives twice in a row, its partner has not changed or was lost, so the
 * last known partner is used and the fader never freezes. Nothing is produced until both
 * halves have been seen at least once: a guess would hide a wrong profile.
 */
export class FourteenBitPairer {
  readonly #latest: Partial<Record<Half, number>> = {};
  #waiting: { readonly half: Half; readonly timeMs: number } | null = null;

  /** Takes one half and returns the position from 0 to 1, or null while waiting for the other. */
  push(half: Half, value: number, timeMs: number): number | null {
    this.#latest[half] = value;
    const waiting = this.#waiting;
    const repeated = waiting?.half === half;
    const paired =
      waiting !== null && !repeated && Math.abs(timeMs - waiting.timeMs) <= PAIR_WINDOW_MS;

    this.#waiting = paired ? null : { half, timeMs };
    return paired || repeated ? this.#position() : null;
  }

  #position(): number | null {
    const { msb, lsb } = this.#latest;
    return msb === undefined || lsb === undefined ? null : ((msb << 7) | lsb) / MAX_14_BIT;
  }
}
