import { type AddressType, addressTypeOf, normaliseStatus } from '../profile/address';

/** An address the controller used that the profile does not describe. */
export interface UnknownAddress {
  /** `other` covers everything a profile cannot describe yet, such as pitch bend or clock. */
  readonly type: AddressType | 'other';
  /** Status byte, with Note Off folded into Note On so one button gives one entry. */
  readonly status: number;
  /** Zero-based channel, or null for system messages, which have none. */
  readonly channel: number | null;
  /** Note or CC number, or null for type `other`. */
  readonly number: number | null;
  /** How many messages arrived from this address. */
  readonly count: number;
}

const describeAddress = (status: number, data1: number | undefined): UnknownAddress => {
  const type = data1 === undefined ? null : addressTypeOf(status);
  return {
    type: type ?? 'other',
    status: normaliseStatus(status),
    channel: status < 0xf0 ? status & 0x0f : null,
    // Data bytes of other messages are values, not addresses, and would flood the list.
    number: type === null ? null : (data1 ?? null),
    count: 0,
  };
};

/** Counts unknown messages per address, so holding a key down gives one row and not thousands. */
export class UnknownMessages {
  readonly #entries = new Map<string, UnknownAddress>();

  /** Counts one message. An empty message has no address and is ignored. */
  record(bytes: Uint8Array): void {
    const [status, data1] = bytes;
    if (status === undefined) return;
    const address = describeAddress(status, data1);
    const key = `${address.status}:${address.number ?? 'none'}`;
    const count = (this.#entries.get(key)?.count ?? 0) + 1;
    this.#entries.set(key, Object.freeze({ ...address, count }));
  }

  /** The addresses seen so far, in order of first appearance. */
  list(): readonly UnknownAddress[] {
    return Object.freeze([...this.#entries.values()]);
  }
}
