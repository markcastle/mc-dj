import { MessageLog, RateMeter, type LogEntry, type RawMidi } from '@mc-dj/midi';
import { delayStats, type DelayStats } from './delayStats';

/** Rows in the live table. More would scroll past too quickly to be read. */
export const TABLE_LIMIT = 200;
/** Messages kept for the recording. When full, the oldest make way. */
export const RECORDING_LIMIT = 50_000;
/** Delay figures cover this many recent messages, which keeps each update quick. */
export const DELAY_SAMPLE_LIMIT = 2_000;

/** What the monitor shows at one moment. */
export interface TrafficSnapshot {
  /** Oldest first. Stands still while paused. */
  readonly entries: readonly LogEntry[];
  readonly paused: boolean;
  /** Every message since the last clear, including those no longer kept. */
  readonly messageCount: number;
  /** How many messages the recording would contain. */
  readonly recordedCount: number;
  readonly perSecond: number;
  readonly peakPerSecond: number;
  /** Null until a message has arrived. */
  readonly delay: DelayStats | null;
}

/** Counts, times and remembers raw messages. Pausing only freezes the table. */
export class MessageMonitor {
  readonly #now: () => number;
  readonly #changed: () => void;
  readonly #table = new MessageLog(TABLE_LIMIT);
  readonly #recording = new MessageLog(RECORDING_LIMIT);
  #rate: RateMeter;
  #delays: number[] = [];
  #messageCount = 0;
  #peakPerSecond = 0;
  #frozen: readonly LogEntry[] | null = null;
  #snapshot: TrafficSnapshot | null = null;

  /** @param changed Called when the person changes something that should show at once. */
  constructor(now: () => number, changed: () => void) {
    this.#now = now;
    this.#changed = changed;
    this.#rate = new RateMeter({ now });
  }

  /** Takes in one message. Runs for every message, so it stays cheap. */
  record(message: RawMidi): void {
    this.#delays.push(this.#now() - message.timeMs);
    if (this.#delays.length > DELAY_SAMPLE_LIMIT) this.#delays.shift();
    this.#table.append(message);
    this.#recording.append(message);
    this.#messageCount += 1;
    this.#rate.record();
    this.#peakPerSecond = Math.max(this.#peakPerSecond, this.#rate.perSecond());
    this.#snapshot = null;
  }

  /** Freezes or releases the table. Counting and recording carry on either way. */
  setPaused(paused: boolean): void {
    this.#frozen = paused ? this.#table.entries() : null;
    this.#snapshot = null;
    this.#changed();
  }

  /** Empties the table, the counters and the recording. */
  clear(): void {
    this.reset();
    this.#changed();
  }

  /** Forgets everything without announcing it, for when another device is selected. */
  reset(): void {
    this.#table.clear();
    this.#recording.clear();
    this.#rate = new RateMeter({ now: this.#now });
    this.#delays = [];
    this.#messageCount = 0;
    this.#peakPerSecond = 0;
    if (this.#frozen) this.#frozen = [];
    this.#snapshot = null;
  }

  /** The kept messages, oldest first, for saving to a file. */
  recording(): readonly RawMidi[] {
    return this.#recording.entries().map(({ message }) => message);
  }

  /** Returns the same object until something changes, which includes the rate falling. */
  snapshot(): TrafficSnapshot {
    const perSecond = this.#rate.perSecond();
    if (this.#snapshot?.perSecond !== perSecond) this.#snapshot = null;
    this.#snapshot ??= {
      entries: this.#frozen ?? this.#table.entries(),
      paused: this.#frozen !== null,
      messageCount: this.#messageCount,
      recordedCount: Math.min(this.#messageCount, RECORDING_LIMIT),
      perSecond,
      peakPerSecond: this.#peakPerSecond,
      delay: delayStats(this.#delays),
    };
    return this.#snapshot;
  }
}
