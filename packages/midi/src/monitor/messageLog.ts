import type { RawMidi } from '../types';

/** One remembered message. */
export interface LogEntry {
  /** Counts up from 1 and is never reused, so it makes a stable list key. */
  readonly sequence: number;
  readonly message: RawMidi;
}

/**
 * Remembers the most recent messages and forgets the rest.
 *
 * A jog wheel can send hundreds of messages a second, so the monitor needs a limit.
 * When the log is full, each new message replaces the oldest. A gap between the
 * sequence numbers you last saw and the oldest entry tells you how many you missed.
 */
export class MessageLog {
  readonly capacity: number;
  /** Until full this grows; afterwards the slot at `#oldest` is overwritten next. */
  #ring: LogEntry[] = [];
  #oldest = 0;
  #lastSequence = 0;
  #snapshot: readonly LogEntry[] | undefined;

  /**
   * @param capacity How many messages to keep.
   * @throws RangeError when `capacity` is not a positive whole number.
   */
  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError(`MessageLog capacity must be a positive whole number, not ${capacity}.`);
    }
    this.capacity = capacity;
  }

  /** Adds a message and returns its entry. Takes constant time. */
  append(message: RawMidi): LogEntry {
    this.#lastSequence += 1;
    const entry: LogEntry = { sequence: this.#lastSequence, message };
    if (this.#ring.length < this.capacity) {
      this.#ring.push(entry);
    } else {
      this.#ring[this.#oldest] = entry;
      this.#oldest = (this.#oldest + 1) % this.capacity;
    }
    this.#snapshot = undefined;
    return entry;
  }

  /**
   * The remembered messages, oldest first. Returns the same array until the log
   * changes, so a UI can compare by reference to skip needless rendering.
   */
  entries(): readonly LogEntry[] {
    this.#snapshot ??= [...this.#ring.slice(this.#oldest), ...this.#ring.slice(0, this.#oldest)];
    return this.#snapshot;
  }

  /** Forgets every message. Sequence numbers carry on from where they were. */
  clear(): void {
    this.#ring = [];
    this.#oldest = 0;
    this.#snapshot = undefined;
  }
}
