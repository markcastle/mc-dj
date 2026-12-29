import {
  CoverageTracker,
  formatHex,
  type CompiledProfile,
  type ControlEvent,
  type CoverageSnapshot,
  type RawMidi,
} from '@mc-dj/midi';
import { identify } from '../identify';
import { AddressBook, addressRecordKey, type AddressRecord } from './AddressBook';

/** The most recent thing the controller did. */
export type LastTouched =
  | { readonly kind: 'control'; readonly event: ControlEvent }
  | { readonly kind: 'unknown'; readonly hex: string };

/** An unknown address with its evidence and what the person says it belongs to. */
export interface UnknownRow extends AddressRecord {
  readonly channel: number | null;
  readonly note: string;
}

/** What the Controls screen shows at one moment. */
export interface ChecklistSnapshot {
  readonly coverage: CoverageSnapshot;
  readonly unknown: readonly UnknownRow[];
  /** Every address used, known or not. */
  readonly addresses: readonly AddressRecord[];
  readonly last: LastTouched | null;
  /** What the person noticed that the numbers cannot show, such as a wrong name. */
  readonly remarks: string;
}

/** Tracks which controls were proven to work, and gathers evidence about the rest. */
export class ControlChecklist {
  readonly #compiled: CompiledProfile;
  readonly #changed: () => void;
  #tracker: CoverageTracker;
  #addresses: AddressBook;
  readonly #notes = new Map<string, string>();
  #last: LastTouched | null = null;
  #remarks = '';
  #snapshot: ChecklistSnapshot | null = null;

  /** @param changed Called when the person changes something that should show at once. */
  constructor(compiled: CompiledProfile, changed: () => void) {
    this.#compiled = compiled;
    this.#changed = changed;
    this.#tracker = new CoverageTracker(compiled);
    this.#addresses = new AddressBook(compiled);
  }

  /** Takes in one message, and the event the decoder made of it, if any. */
  record(message: RawMidi, event: ControlEvent | null): void {
    this.#addresses.record(message.bytes);
    if (event) {
      this.#tracker.recordEvent(event);
      this.#last = { kind: 'control', event };
    } else {
      this.#tracker.recordUnknown(message);
      // Half of a 14-bit value also has no event, but its control is known.
      if (identify(this.#compiled, message.bytes).kind === 'unknown') {
        this.#last = { kind: 'unknown', hex: formatHex(message.bytes) };
      }
    }
    this.#snapshot = null;
  }

  /** Remembers which control the person says an unknown address belongs to. */
  setNote(key: string, note: string): void {
    this.#notes.set(key, note);
    this.#show();
  }

  setRemarks(remarks: string): void {
    this.#remarks = remarks;
    this.#show();
  }

  /** Starts the checklist again from nothing. */
  restart(): void {
    this.reset();
    this.#show();
  }

  /** Forgets everything without announcing it, for when another device is selected. */
  reset(): void {
    this.#tracker = new CoverageTracker(this.#compiled);
    this.#addresses = new AddressBook(this.#compiled);
    this.#notes.clear();
    this.#last = null;
    this.#remarks = '';
    this.#snapshot = null;
  }

  /** Returns the same object until something changes. */
  snapshot(): ChecklistSnapshot {
    this.#snapshot ??= this.#build();
    return this.#snapshot;
  }

  #show(): void {
    this.#snapshot = null;
    this.#changed();
  }

  #build(): ChecklistSnapshot {
    const coverage = this.#tracker.snapshot();
    const unknown = coverage.unknown.flatMap(({ status, number, channel }) => {
      const key = addressRecordKey(status, number);
      const record = this.#addresses.get(key);
      return record ? [{ ...record, channel, note: this.#notes.get(key) ?? '' }] : [];
    });
    return {
      coverage,
      unknown,
      addresses: this.#addresses.list(),
      last: this.#last,
      remarks: this.#remarks,
    };
  }
}
