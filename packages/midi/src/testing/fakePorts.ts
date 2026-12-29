import type {
  MidiInputLike,
  MidiMessageListener,
  MidiOutputLike,
  MidiPortLike,
} from '../transport/webMidiLike';

/** What a fake port needs to know about itself. */
export interface FakePortDetails {
  readonly id: string;
  readonly name: string | null;
  readonly manufacturer: string | null;
}

abstract class FakePort implements MidiPortLike {
  readonly id: string;
  readonly name: string | null;
  readonly manufacturer: string | null;
  state: 'connected' | 'disconnected' = 'connected';

  constructor({ id, name, manufacturer }: FakePortDetails) {
    this.id = id;
    this.name = name;
    this.manufacturer = manufacturer;
  }
}

/** An input port whose messages come from the test. Driven through `FakeController`. */
export class FakeMidiInput extends FakePort implements MidiInputLike {
  readonly #listeners = new Set<MidiMessageListener>();

  addEventListener(_type: 'midimessage', listener: MidiMessageListener): void {
    this.#listeners.add(listener);
  }

  removeEventListener(_type: 'midimessage', listener: MidiMessageListener): void {
    this.#listeners.delete(listener);
  }

  /** Delivers one message event to everything listening. */
  dispatch(data: Uint8Array | null, timeStamp: number): void {
    for (const listener of [...this.#listeners]) listener({ data, timeStamp });
  }
}

/** An output port that hands every message to `onSend`. Driven through `FakeController`. */
export class FakeMidiOutput extends FakePort implements MidiOutputLike {
  readonly #onSend: (bytes: Uint8Array) => void;

  constructor(details: FakePortDetails, onSend: (bytes: Uint8Array) => void) {
    super(details);
    this.#onSend = onSend;
  }

  send(bytes: Uint8Array): void {
    if (this.state === 'disconnected') {
      throw new DOMException('The port is disconnected.', 'InvalidStateError');
    }
    this.#onSend(bytes);
  }
}
