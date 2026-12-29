import {
  initMessages,
  ProfileDecoder,
  type CompiledProfile,
  type DeviceId,
  type MidiDevice,
  type MidiError,
  type MidiTransport,
  type RawMidi,
} from '@mc-dj/midi';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { ControlChecklist, type ChecklistSnapshot } from '../controls/ControlChecklist';
import { JogBench, type JogSnapshot } from '../jog/JogBench';
import { LedBench, type LedSnapshot } from '../leds/LedBench';
import { MessageMonitor, type TrafficSnapshot } from '../monitor/MessageMonitor';
import { draftProfile } from '../profile';
import { chooseDevice } from './chooseDevice';
import { timeoutScheduler, type Scheduler } from './scheduler';
import { UpdateBatcher } from './UpdateBatcher';

export type ConnectionState =
  | { readonly phase: 'idle' | 'connecting' | 'connected' }
  | { readonly phase: 'failed'; readonly error: MidiError };

/** Everything the MIDI screens show. Each part keeps its identity until it changes. */
export interface MidiSessionState {
  readonly connection: ConnectionState;
  readonly devices: readonly MidiDevice[];
  /** The device being tested. Kept while unplugged, so its results are not lost. */
  readonly selected: MidiDevice | null;
  /** False while the selected device is unplugged, or when there is none. */
  readonly present: boolean;
  /** Why the controller could not be asked for its knob positions, if that failed. */
  readonly startupProblem: string | null;
  readonly traffic: TrafficSnapshot;
  readonly checklist: ChecklistSnapshot;
  readonly jogs: JogSnapshot;
  readonly leds: LedSnapshot;
}

export interface MidiSessionOptions {
  readonly midi: MidiTransport;
  readonly now: () => number;
  readonly scheduler?: Scheduler;
  readonly compiled?: CompiledProfile;
}

/**
 * One MIDI test session, shared by all four screens and kept while moving between them.
 *
 * It owns the connection and passes each message to four independent parts, which hold the
 * results. Messages never touch React: the parts collect them, and {@link state} is
 * updated a few times a second. What a person does (a button, a note) shows at once.
 */
export class MidiSession {
  readonly compiled: CompiledProfile;
  readonly state: StoreApi<MidiSessionState>;
  readonly monitor: MessageMonitor;
  readonly checklist: ControlChecklist;
  readonly jogs: JogBench;
  readonly leds: LedBench;
  readonly #midi: MidiTransport;
  readonly #batcher: UpdateBatcher;
  #decoder: ProfileDecoder;
  #stopListening: () => void = () => undefined;
  #pinned = false;

  constructor({
    midi,
    now,
    scheduler = timeoutScheduler,
    compiled = draftProfile,
  }: MidiSessionOptions) {
    const publish = () => this.#publish();
    this.compiled = compiled;
    this.#midi = midi;
    this.#decoder = new ProfileDecoder(compiled);
    this.#batcher = new UpdateBatcher(scheduler, publish);
    this.monitor = new MessageMonitor(now, publish);
    this.checklist = new ControlChecklist(compiled, publish);
    this.jogs = new JogBench(publish);
    this.leds = new LedBench({
      compiled,
      now,
      scheduler,
      changed: publish,
      send: (bytes) => midi.send(this.state.getState().selected?.id ?? '', bytes),
    });
    this.state = createStore<MidiSessionState>()(() => ({
      connection: { phase: 'idle' },
      devices: [],
      selected: null,
      present: false,
      startupProblem: null,
      ...this.#results(),
    }));
    midi.onDeviceChange(() => this.#syncDevices());
  }

  /** Asks for MIDI access. Call from a click, because the browser may show a prompt. */
  async connect(): Promise<void> {
    this.state.setState({ connection: { phase: 'connecting' } });
    const result = await this.#midi.connect();
    if (!result.ok) {
      this.state.setState({ connection: { phase: 'failed', error: result.error } });
      return;
    }
    this.state.setState({ connection: { phase: 'connected' } });
    this.#syncDevices();
  }

  /** Tests another device. Results start again, so two devices never end up in one result. */
  select(id: DeviceId): void {
    this.#pinned = true;
    this.#adopt(id);
  }

  #syncDevices(): void {
    const { selected } = this.state.getState();
    this.#adopt(chooseDevice(this.#midi.devices(), selected, this.#pinned));
  }

  #adopt(id: DeviceId | null): void {
    const devices = this.#midi.devices();
    const { selected: before, present: wasPresent } = this.state.getState();
    const device = devices.find((candidate) => candidate.id === id);
    const switched = before?.id !== id;
    const hadOutput = !switched && wasPresent && before.hasOutput;

    if (switched) this.#startAfresh(id);
    if (!device) this.leds.deviceGone();
    // A half received 14-bit value must not be completed by the first message after a replug.
    if (!wasPresent || switched) this.#decoder = new ProfileDecoder(this.compiled);
    this.state.setState({
      devices,
      selected: device ?? (switched ? null : before),
      present: device !== undefined,
    });
    if (device?.hasOutput === true && !hadOutput) this.#askForPositions();
  }

  #startAfresh(id: DeviceId | null): void {
    this.#stopListening();
    for (const part of [this.monitor, this.checklist, this.jogs, this.leds]) part.reset();
    if (id !== null) {
      this.#stopListening = this.#midi.onMessage(id, (message) => this.#receive(message));
    }
  }

  #askForPositions(): void {
    const results = initMessages(this.compiled.profile).map((bytes) =>
      this.leds.send(bytes, 'Start-up message'),
    );
    const failed = results.find((result) => !result.ok);
    this.state.setState({ startupProblem: failed?.ok === false ? failed.error.message : null });
  }

  #receive(message: RawMidi): void {
    // First, because it measures how late the message is.
    this.monitor.record(message);
    const event = this.#decoder.decode(message);
    this.checklist.record(message, event);
    if (event) this.jogs.record(event);
    this.#batcher.request();
  }

  #publish(): void {
    const results = this.#results();
    this.state.setState(results);
    // Nothing arrives to announce silence, so keep looking until the rate has fallen to zero.
    if (results.traffic.perSecond > 0) this.#batcher.request();
  }

  #results() {
    return {
      traffic: this.monitor.snapshot(),
      checklist: this.checklist.snapshot(),
      jogs: this.jogs.snapshot(),
      leds: this.leds.snapshot(),
    };
  }
}
