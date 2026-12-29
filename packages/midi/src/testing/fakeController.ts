import { FakeMidiInput, FakeMidiOutput } from './fakePorts';

/** Describes a pretend controller. Everything has a sensible default except its name. */
export interface FakeControllerOptions {
  readonly name: string | null;
  readonly manufacturer?: string | null;
  /** Set to `false` for a device that never sends us anything. */
  readonly hasInput?: boolean;
  /** Set to `false` for a device with no LEDs to light. */
  readonly hasOutput?: boolean;
}

/** What a controller needs from the access object it is plugged into. */
export interface FakeControllerHost {
  /** Returns a port id that has not been used before. */
  nextPortId(): string;
  /** Called after each port changes, as the browser does. */
  portChanged(): void;
}

/**
 * One pretend controller. Get one from `FakeMidiAccess.plug`, then use it as
 * your hands on the hardware: move a control with {@link receive}, pull the cable
 * with {@link unplug}, and check which LEDs were lit with {@link sent}.
 */
export class FakeController {
  readonly #options: FakeControllerOptions;
  readonly #host: FakeControllerHost;
  readonly #sent: Uint8Array[] = [];
  #input: FakeMidiInput | undefined;
  #output: FakeMidiOutput | undefined;
  #sendError: Error | undefined;

  constructor(options: FakeControllerOptions, host: FakeControllerHost) {
    this.#options = options;
    this.#host = host;
    this.#createPorts();
  }

  /** The input port, if there is one. Tests rarely need it directly. */
  get input(): FakeMidiInput | undefined {
    return this.#input;
  }

  /** The output port, if there is one. Tests rarely need it directly. */
  get output(): FakeMidiOutput | undefined {
    return this.#output;
  }

  /** Every message sent to this controller, oldest first. Kept across a replug. */
  get sent(): readonly Uint8Array[] {
    return this.#sent;
  }

  /**
   * Pretends the controller sent a message, for example
   * `controller.receive([0x91, 0x07, 0x7f], 1200)`.
   *
   * @param bytes The message, or `null` for the empty event the Web MIDI types allow.
   * @param timeMs The receipt time the app will see. Defaults to 0.
   * @throws Error when the controller is unplugged or has no input, since the test
   * would otherwise pass for the wrong reason.
   */
  receive(bytes: ArrayLike<number> | null, timeMs = 0): void {
    if (this.#input?.state !== 'connected') {
      throw new Error('This fake controller has no connected input, so it cannot send messages.');
    }
    this.#input.dispatch(bytes === null ? null : Uint8Array.from(bytes), timeMs);
  }

  /** Makes every later send throw `error`, until {@link allowSends}. */
  failSends(error: Error = new DOMException('Send failed.', 'InvalidAccessError')): void {
    this.#sendError = error;
  }

  /** Undoes {@link failSends}. */
  allowSends(): void {
    this.#sendError = undefined;
  }

  /** Pulls the cable. The input and output go one after the other, as in a browser. */
  unplug(): void {
    this.#setState('disconnected');
  }

  /**
   * Plugs the cable back in.
   *
   * @param options.newPortIds Set to `true` to imitate a browser that treats the
   * returning controller as new ports. By default the old ports come back.
   */
  replug({ newPortIds = false }: { readonly newPortIds?: boolean } = {}): void {
    if (newPortIds) this.#createPorts();
    this.#setState('connected');
  }

  #createPorts(): void {
    const { name, manufacturer = null, hasInput = true, hasOutput = true } = this.#options;
    const details = () => ({ id: this.#host.nextPortId(), name, manufacturer });
    this.#input = hasInput ? new FakeMidiInput(details()) : undefined;
    this.#output = hasOutput
      ? new FakeMidiOutput(details(), (bytes) => this.#record(bytes))
      : undefined;
    // Ports start unplugged so that connecting them is announced one at a time.
    for (const port of [this.#input, this.#output]) if (port) port.state = 'disconnected';
  }

  #setState(state: 'connected' | 'disconnected'): void {
    for (const port of [this.#input, this.#output]) {
      if (port === undefined || port.state === state) continue;
      port.state = state;
      this.#host.portChanged();
    }
  }

  #record(bytes: Uint8Array): void {
    if (this.#sendError !== undefined) throw this.#sendError;
    this.#sent.push(Uint8Array.from(bytes));
  }
}
