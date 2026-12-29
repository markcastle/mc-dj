import type {
  MidiAccessLike,
  MidiInputLike,
  MidiOutputLike,
  MidiPortMapLike,
} from '../transport/webMidiLike';
import { FakeController, type FakeControllerOptions } from './fakeController';

const isPresent = <T>(value: T | undefined): value is T => value !== undefined;

/**
 * A pretend Web MIDI system for tests: plug controllers in, move their controls,
 * and see what was sent to them, with no browser and no hardware.
 *
 * Give its {@link requestAccess} to a real `WebMidiTransport`. That way a UI test
 * exercises the same transport code the app ships with.
 *
 * @example
 * ```ts
 * const midi = new FakeMidiAccess();
 * const controller = midi.plug({ name: 'DJControl Inpulse 200 MK2', manufacturer: 'Hercules' });
 * const transport = new WebMidiTransport(midi.requestAccess);
 * await transport.connect();
 *
 * controller.receive([0x91, 0x07, 0x7f], 1200); // press a button at 1200 ms
 * expect(controller.sent).toEqual([Uint8Array.of(0x91, 0x07, 0x7f)]); // its LED was lit
 * controller.unplug();
 * ```
 */
export class FakeMidiAccess implements MidiAccessLike {
  readonly inputs: MidiPortMapLike<MidiInputLike> = {
    values: () => this.#controllers.map(({ input }) => input).filter(isPresent),
  };
  readonly outputs: MidiPortMapLike<MidiOutputLike> = {
    values: () => this.#controllers.map(({ output }) => output).filter(isPresent),
  };
  readonly #controllers: FakeController[] = [];
  readonly #stateListeners = new Set<() => void>();
  #accessError: Error | undefined;
  #accessRequests = 0;
  #portsCreated = 0;

  /**
   * Stands in for `navigator.requestMIDIAccess`. Already bound, so it can be passed
   * straight to a constructor.
   */
  readonly requestAccess = (): Promise<MidiAccessLike> => {
    this.#accessRequests += 1;
    return this.#accessError === undefined
      ? Promise.resolve(this)
      : Promise.reject(this.#accessError);
  };

  /** How many times access was requested, for checking that a prompt appears only once. */
  get accessRequests(): number {
    return this.#accessRequests;
  }

  /**
   * Makes later access requests fail. By default this is the person pressing "Block".
   * Pass `new TypeError()` to imitate a browser without Web MIDI.
   */
  failAccess(error: Error = new DOMException('Permission denied.', 'NotAllowedError')): void {
    this.#accessError = error;
  }

  /** Undoes {@link failAccess}, as if the person changed their mind. */
  allowAccess(): void {
    this.#accessError = undefined;
  }

  /** Plugs in a new controller. Works before or after access is granted. */
  plug(options: FakeControllerOptions): FakeController {
    const controller = new FakeController(options, {
      nextPortId: () => {
        this.#portsCreated += 1;
        return `port-${this.#portsCreated}`;
      },
      portChanged: () => {
        for (const listener of [...this.#stateListeners]) listener();
      },
    });
    this.#controllers.push(controller);
    controller.replug();
    return controller;
  }

  addEventListener(_type: 'statechange', listener: () => void): void {
    this.#stateListeners.add(listener);
  }
}
