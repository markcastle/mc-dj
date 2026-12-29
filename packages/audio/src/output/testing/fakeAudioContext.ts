import type {
  AudioContextLike,
  AudioNodeLike,
  AudioParamLike,
  DestinationLike,
  GainLike,
  OscillatorLike,
} from '../webAudio';

/** Test double for a parameter that can also be asked what level it has at a given time. */
export class FakeParam implements AudioParamLike {
  #events: { kind: 'set' | 'ramp'; value: number; time: number }[] = [];
  #initial = 1;

  get value(): number {
    return this.#initial;
  }
  set value(value: number) {
    this.#initial = value;
  }
  setValueAtTime(value: number, time: number): void {
    this.#events.push({ kind: 'set', value, time });
  }
  linearRampToValueAtTime(value: number, time: number): void {
    this.#events.push({ kind: 'ramp', value, time });
  }
  cancelScheduledValues(time: number): void {
    this.#events = this.#events.filter((event) => event.time < time);
  }

  /** The level at `time`, following Web Audio's automation rules. */
  at(time: number): number {
    let previous = { value: this.#initial, time: 0 };
    for (const event of this.#events) {
      if (event.time > time) {
        if (event.kind === 'set') return previous.value;
        const progress = (time - previous.time) / (event.time - previous.time);
        return previous.value + (event.value - previous.value) * progress;
      }
      previous = event;
    }
    return previous.value;
  }
}

/** Test double that remembers its connections. */
export class FakeNode implements AudioNodeLike {
  readonly connections: { to: AudioNodeLike; output: number; input: number }[] = [];
  connect(to: AudioNodeLike, output = 0, input = 0): void {
    this.connections.push({ to, output, input });
  }
  disconnect(): void {
    this.connections.length = 0;
  }
}

/** Test double for a tone source. Call `end()` to simulate the browser finishing it. */
export class FakeOscillator extends FakeNode implements OscillatorLike {
  readonly frequency = new FakeParam();
  startedAt = Infinity;
  stoppedAt = Infinity;
  end: () => void = () => undefined;
  start(when = 0): void {
    this.startedAt = when;
  }
  stop(when = 0): void {
    this.stoppedAt = when;
  }
  addEventListener(_type: 'ended', listener: () => void): void {
    this.end = listener;
  }
}

/** Test double for a volume control. */
export class FakeGain extends FakeNode implements GainLike {
  readonly gain = new FakeParam();
}

/** Test double for the hardware output. Like a browser, it rejects an excessive count. */
export class FakeDestination extends FakeNode implements DestinationLike {
  channelCountMode: ChannelCountMode = 'max';
  channelInterpretation: ChannelInterpretation = 'speakers';
  #channelCount = 2;

  constructor(readonly maxChannelCount: number) {
    super();
  }
  get channelCount(): number {
    return this.#channelCount;
  }
  set channelCount(count: number) {
    if (count > this.maxChannelCount) throw new RangeError('IndexSizeError');
    this.#channelCount = count;
  }
}

/** One tone as wired by the code under test. */
export interface FakeTone {
  readonly oscillator: FakeOscillator;
  readonly envelope: FakeGain;
}

/** In-memory `AudioContext` with a clock that the test moves by setting `currentTime`. */
export class FakeAudioContext implements AudioContextLike {
  readonly sampleRate = 48000;
  readonly baseLatency = 0.01;
  outputLatency?: number;
  currentTime = 1;
  state = 'suspended';
  sinkId?: string;
  closeCount = 0;
  readonly destination: FakeDestination;
  readonly mergers: { node: FakeNode; inputs: number }[] = [];
  readonly oscillators: FakeOscillator[] = [];
  readonly gains: FakeGain[] = [];
  emitError: () => void = () => undefined;
  /** Replace to simulate a browser that refuses, stalls or fails to start. */
  onResume: () => Promise<void> = () => {
    this.state = 'running';
    return Promise.resolve();
  };

  constructor(maxChannelCount = 4) {
    this.destination = new FakeDestination(maxChannelCount);
  }
  createOscillator(): FakeOscillator {
    const node = new FakeOscillator();
    this.oscillators.push(node);
    return node;
  }
  createGain(): FakeGain {
    const node = new FakeGain();
    this.gains.push(node);
    return node;
  }
  createChannelMerger(inputs: number): FakeNode {
    const node = new FakeNode();
    this.mergers.push({ node, inputs });
    return node;
  }
  resume(): Promise<void> {
    return this.onResume();
  }
  close(): Promise<void> {
    this.closeCount++;
    if (this.state === 'closed') return Promise.reject(new Error('already closed'));
    this.state = 'closed';
    return Promise.resolve();
  }
  addEventListener(_type: 'error', listener: () => void): void {
    this.emitError = listener;
  }

  /** The merger inputs that are audible at `time`, in order. */
  audibleChannels(time: number): number[] {
    return this.oscillators
      .flatMap((oscillator, index) => {
        const envelope = this.gains[index];
        const sounding = oscillator.startedAt <= time && time < oscillator.stoppedAt;
        return envelope && sounding && envelope.gain.at(time) > 0
          ? envelope.connections.map(({ input }) => input)
          : [];
      })
      .sort((a, b) => a - b);
  }
}
