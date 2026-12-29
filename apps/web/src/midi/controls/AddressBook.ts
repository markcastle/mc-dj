import { formatHex, parseMidiMessage, type CompiledProfile } from '@mc-dj/midi';
import { foldNoteOff, identify } from '../identify';

/** Enough to tell a button (two values) from a wheel (1 and 127) or a fader (many). */
const EXAMPLE_LIMIT = 8;

/** Everything one address has sent. This is the evidence for correcting a profile. */
export interface AddressRecord {
  readonly key: string;
  /** Status byte, with Note Off counted as Note On. */
  readonly status: number;
  /** Note or controller number, or null for messages that have none. */
  readonly number: number | null;
  readonly count: number;
  readonly minValue: number | null;
  readonly maxValue: number | null;
  /** The first few different messages, as hex. */
  readonly examples: readonly string[];
  /** The control the profile has at this address, or null when it has none. */
  readonly controlId: string | null;
}

/** The key of an address. Matches how `CoverageTracker` groups unknown messages. */
export const addressRecordKey = (status: number, number: number | null): string =>
  `${status}:${number ?? 'none'}`;

/** Keeps one {@link AddressRecord} for each address, whether the profile knows it or not. */
export class AddressBook {
  readonly #compiled: CompiledProfile;
  readonly #records = new Map<string, AddressRecord>();
  #snapshot: readonly AddressRecord[] | null = null;

  constructor(compiled: CompiledProfile) {
    this.#compiled = compiled;
  }

  /** Counts one message towards its address. */
  record(bytes: Uint8Array): void {
    const [rawStatus, first] = bytes;
    if (rawStatus === undefined) return;
    const status = foldNoteOff(rawStatus);
    const family = status & 0xf0;
    const number = family === 0x90 || family === 0xb0 ? (first ?? null) : null;
    const key = addressRecordKey(status, number);
    const known = this.#records.get(key) ?? this.#create(key, status, number, bytes);
    this.#records.set(key, this.#counted(known, bytes));
    this.#snapshot = null;
  }

  /** The record for an address, if it has been used. */
  get(key: string): AddressRecord | undefined {
    return this.#records.get(key);
  }

  /** Every address used so far, in order of first appearance. */
  list(): readonly AddressRecord[] {
    this.#snapshot ??= [...this.#records.values()];
    return this.#snapshot;
  }

  #create(key: string, status: number, number: number | null, bytes: Uint8Array): AddressRecord {
    const identity = identify(this.#compiled, bytes);
    return {
      key,
      status,
      number,
      count: 0,
      minValue: null,
      maxValue: null,
      examples: [],
      controlId: identity.kind === 'control' ? identity.controlId : null,
    };
  }

  #counted(record: AddressRecord, bytes: Uint8Array): AddressRecord {
    const parsed = parseMidiMessage(bytes);
    const value = 'value' in parsed ? parsed.value : 'velocity' in parsed ? parsed.velocity : null;
    const { examples, minValue, maxValue } = record;
    // Formatting is only worth its cost while there is still room for another example.
    const hex = examples.length < EXAMPLE_LIMIT ? formatHex(bytes) : null;
    return {
      ...record,
      count: record.count + 1,
      minValue: value === null ? minValue : Math.min(minValue ?? value, value),
      maxValue: value === null ? maxValue : Math.max(maxValue ?? value, value),
      examples: hex === null || examples.includes(hex) ? examples : [...examples, hex],
    };
  }
}
