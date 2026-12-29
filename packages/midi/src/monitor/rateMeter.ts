/** Settings for a {@link RateMeter}. */
export interface RateMeterOptions {
  /** The current time in milliseconds. In the app, `() => performance.now()`. */
  readonly now: () => number;
  /** How far back to look. Longer is steadier, shorter reacts faster. Defaults to 1000. */
  readonly windowMs?: number;
}

/**
 * Measures how many messages per second are arriving, averaged over a sliding window.
 *
 * Call {@link record} for each message and {@link perSecond} whenever the display
 * refreshes. The reading falls back to 0 by itself once messages stop, but only
 * when it is read, so keep polling it.
 */
export class RateMeter {
  readonly #now: () => number;
  readonly #windowMs: number;
  #times: number[] = [];

  /** @throws RangeError when `windowMs` is not a positive, finite number. */
  constructor({ now, windowMs = 1000 }: RateMeterOptions) {
    if (!Number.isFinite(windowMs) || windowMs <= 0) {
      throw new RangeError(`RateMeter windowMs must be a positive number, not ${windowMs}.`);
    }
    this.#now = now;
    this.#windowMs = windowMs;
  }

  /** Counts one message as having arrived now. */
  record(): void {
    const now = this.#now();
    this.#forgetBefore(now - this.#windowMs);
    this.#times.push(now);
  }

  /** The current rate, in messages per second. */
  perSecond(): number {
    this.#forgetBefore(this.#now() - this.#windowMs);
    return (this.#times.length * 1000) / this.#windowMs;
  }

  #forgetBefore(cutoff: number): void {
    const firstKept = this.#times.findIndex((time) => time > cutoff);
    if (firstKept !== 0) this.#times = firstKept === -1 ? [] : this.#times.slice(firstKept);
  }
}
