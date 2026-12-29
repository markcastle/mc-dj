/**
 * The few parts of the Web MIDI API that MC-DJ uses, written as plain interfaces.
 *
 * The browser's own `MIDIAccess` satisfies {@link MidiAccessLike}, and so does
 * `FakeMidiAccess`, so the transport can be tested without a browser. Add a member
 * here only when the transport needs it: every addition is more for a fake to imitate.
 */
export interface MidiAccessLike {
  readonly inputs: MidiPortMapLike<MidiInputLike>;
  readonly outputs: MidiPortMapLike<MidiOutputLike>;
  /** Fires whenever any port appears, disappears, opens or closes. */
  addEventListener(type: 'statechange', listener: () => void): void;
}

/** The part of the browser's port maps we need: a way to walk the ports. */
export interface MidiPortMapLike<P> {
  values(): Iterable<P>;
}

/** What input and output ports have in common. */
export interface MidiPortLike {
  /** The browser's own id. It can change between sessions, so it is never shown to the app. */
  readonly id: string;
  readonly name: string | null;
  readonly manufacturer: string | null;
  /** A browser may keep listing an unplugged port, marked `disconnected`. */
  readonly state: 'connected' | 'disconnected';
}

/** A port that delivers messages from the controller to us. */
export interface MidiInputLike extends MidiPortLike {
  /** Adding a `midimessage` listener also opens the port. */
  addEventListener(type: 'midimessage', listener: MidiMessageListener): void;
  removeEventListener(type: 'midimessage', listener: MidiMessageListener): void;
}

/** A port that carries messages from us to the controller. */
export interface MidiOutputLike extends MidiPortLike {
  /** Throws when the port is unavailable or the bytes are not a valid message. */
  send(bytes: Uint8Array): void;
}

/** The part of the browser's `MIDIMessageEvent` we read. */
export interface MidiMessageEventLike {
  readonly data: Uint8Array | null;
  /** Receipt time on the `performance.now()` clock, in milliseconds. */
  readonly timeStamp: number;
}

/** Handles one incoming message event. */
export type MidiMessageListener = (event: MidiMessageEventLike) => void;
