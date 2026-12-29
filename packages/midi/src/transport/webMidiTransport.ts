import { appError, err, ok, type Result, type Unsubscribe } from '@mc-dj/core';
import type {
  DeviceChange,
  DeviceId,
  MidiDevice,
  MidiError,
  MidiTransport,
  RawMidi,
} from '../types';
import { toAccessError } from './accessError';
import { diffSnapshots, pairPorts, type DeviceSnapshot } from './deviceSnapshot';
import { Emitter } from './emitter';
import { PortSlots } from './portSlots';
import type { MidiAccessLike, MidiInputLike, MidiMessageListener } from './webMidiLike';

/**
 * Talks to MIDI controllers through the browser's Web MIDI API.
 *
 * In the app, create it with `createBrowserMidiTransport()`. In tests, pass the
 * `requestAccess` of a `FakeMidiAccess`.
 *
 * Controllers that are already plugged in when `connect` succeeds are not announced
 * through `onDeviceChange`; read them from `devices()`. A `connected` change can
 * arrive twice for one controller, because browsers announce its input and output
 * separately: treat it as "here is the latest description of this device".
 *
 * @example
 * ```ts
 * const connected = await transport.connect(); // from a click handler
 * if (!connected.ok) return showError(connected.error.message);
 * for (const device of transport.devices()) {
 *   transport.onMessage(device.id, ({ bytes }) => console.log(formatHex(bytes)));
 * }
 * ```
 */
export class WebMidiTransport implements MidiTransport {
  readonly #requestAccess: () => Promise<MidiAccessLike>;
  readonly #inputSlots = new PortSlots();
  readonly #outputSlots = new PortSlots();
  readonly #deviceChanges = new Emitter<DeviceChange>();
  readonly #messages = new Map<DeviceId, Emitter<RawMidi>>();
  readonly #openInputs = new Map<MidiInputLike, MidiMessageListener>();
  #devices: DeviceSnapshot = new Map();
  #connection: Promise<Result<void, MidiError>> | undefined;

  /** @param requestAccess Asks for MIDI access without sysex. May reject or throw. */
  constructor(requestAccess: () => Promise<MidiAccessLike>) {
    this.#requestAccess = requestAccess;
  }

  /**
   * Asks for MIDI access. Repeated calls share one request, and once it has
   * succeeded they do nothing. After a failure, calling again asks again.
   */
  async connect(): Promise<Result<void, MidiError>> {
    this.#connection ??= this.#openAccess();
    const result = await this.#connection;
    if (!result.ok) this.#connection = undefined;
    return result;
  }

  devices(): readonly MidiDevice[] {
    return [...this.#devices.values()].map(({ device }) => device);
  }

  onDeviceChange(listener: (change: DeviceChange) => void): Unsubscribe {
    return this.#deviceChanges.subscribe(listener);
  }

  /** The device does not have to be connected yet: messages flow once it is. */
  onMessage(id: DeviceId, listener: (message: RawMidi) => void): Unsubscribe {
    return this.#messagesFrom(id).subscribe(listener);
  }

  send(id: DeviceId, bytes: Uint8Array): Result<void, MidiError> {
    const target = this.#devices.get(id);
    if (target === undefined) {
      return err(appError('deviceNotFound', 'That controller is not connected.'));
    }
    if (target.output === undefined) {
      return err(
        appError(
          'noOutput',
          `${target.device.name} cannot receive messages, so its lights stay off.`,
        ),
      );
    }
    try {
      target.output.send(bytes);
      return ok(undefined);
    } catch (thrown) {
      return err(
        appError('sendFailed', `The browser could not send to ${target.device.name}.`, thrown),
      );
    }
  }

  async #openAccess(): Promise<Result<void, MidiError>> {
    let access: MidiAccessLike;
    try {
      access = await this.#requestAccess();
    } catch (thrown) {
      return err(toAccessError(thrown));
    }
    access.addEventListener('statechange', () => {
      for (const change of this.#refresh(access)) this.#deviceChanges.emit(change);
    });
    this.#refresh(access);
    return ok(undefined);
  }

  /** Re-reads every port. Cheap, and simpler to trust than patching state event by event. */
  #refresh(access: MidiAccessLike): DeviceChange[] {
    const before = this.#devices;
    this.#devices = pairPorts(
      this.#inputSlots.assign(access.inputs.values()),
      this.#outputSlots.assign(access.outputs.values()),
    );
    this.#syncInputListeners();
    return diffSnapshots(before, this.#devices);
  }

  /** Listens to newly connected inputs and lets go of unplugged ones. */
  #syncInputListeners(): void {
    const current = new Set<MidiInputLike>();
    for (const [id, { input }] of this.#devices) {
      if (input === undefined) continue;
      current.add(input);
      if (!this.#openInputs.has(input)) this.#listenTo(id, input);
    }
    for (const [input, listener] of this.#openInputs) {
      if (current.has(input)) continue;
      input.removeEventListener('midimessage', listener);
      this.#openInputs.delete(input);
    }
  }

  #listenTo(id: DeviceId, input: MidiInputLike): void {
    const messages = this.#messagesFrom(id);
    const listener: MidiMessageListener = ({ data, timeStamp }) => {
      if (data !== null) messages.emit({ bytes: data, timeMs: timeStamp });
    };
    this.#openInputs.set(input, listener);
    input.addEventListener('midimessage', listener);
  }

  /** Emitters are kept by device id, not port, which is what lets listeners survive a replug. */
  #messagesFrom(id: DeviceId): Emitter<RawMidi> {
    const existing = this.#messages.get(id);
    if (existing !== undefined) return existing;
    const created = new Emitter<RawMidi>();
    this.#messages.set(id, created);
    return created;
  }
}
