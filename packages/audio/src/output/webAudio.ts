/**
 * The exact slice of Web Audio that the routing probe touches.
 *
 * A real `AudioContext` satisfies these interfaces structurally, and so does a small
 * fake, which is what lets the probe be tested in node without a sound card.
 */

/** The automation calls needed to fade a gain without clicks. */
export interface AudioParamLike {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  cancelScheduledValues(time: number): unknown;
}

/** Anything that can be wired into the graph. */
export interface AudioNodeLike {
  connect(destination: AudioNodeLike, output?: number, input?: number): unknown;
  disconnect(): void;
}

/** A tone source. */
export interface OscillatorLike extends AudioNodeLike {
  readonly frequency: AudioParamLike;
  start(when?: number): void;
  stop(when?: number): void;
  addEventListener(type: 'ended', listener: () => void): void;
}

/** A volume control. */
export interface GainLike extends AudioNodeLike {
  readonly gain: AudioParamLike;
}

/** The hardware end of the graph, including the channel settings that decide routing. */
export interface DestinationLike extends AudioNodeLike {
  readonly maxChannelCount: number;
  channelCount: number;
  channelCountMode: ChannelCountMode;
  channelInterpretation: ChannelInterpretation;
}

/** The parts of `AudioContext` used by the probe. */
export interface AudioContextLike {
  readonly sampleRate: number;
  readonly currentTime: number;
  readonly state: string;
  readonly baseLatency: number;
  /** Missing in some browsers, and zero until audio has actually been rendered. */
  readonly outputLatency?: number;
  readonly destination: DestinationLike;
  /** The output in use. Absent where outputs cannot be chosen, and in TypeScript's typings. */
  readonly sinkId?: unknown;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
  createChannelMerger(numberOfInputs: number): AudioNodeLike;
  resume(): Promise<void>;
  close(): Promise<void>;
  addEventListener(type: 'error', listener: () => void): void;
}

/** Creates audio contexts, and knows whether this browser can aim one at a chosen output. */
export interface AudioContextFactory<C extends AudioContextLike = AudioContextLike> {
  readonly sinkIdSupported: boolean;
  /** Omitting `sinkId` means the system default output. */
  create(options: { readonly sinkId?: string }): C;
}

/** Resolves after `ms` milliseconds. Injected so that tests do not have to wait. */
export type Wait = (ms: number) => Promise<void>;
