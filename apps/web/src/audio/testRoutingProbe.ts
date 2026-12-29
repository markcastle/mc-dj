import {
  chooseOutputStrategy,
  RoutingProbe,
  type AudioError,
  type AudioErrorKind,
  type AudioOutputDevice,
  type ChannelPair,
  type OutputLatency,
  type ProbeInfo,
} from '@mc-dj/audio';
import { appError, err, ok, type Result } from '@mc-dj/core';

/** Two ordinary outputs and the controller, as Chrome lists them once names are allowed. */
export const testDevices: readonly AudioOutputDevice[] = [
  { id: 'default', label: 'Default - Laptop Speakers' },
  { id: 'laptop', label: 'Laptop Speakers' },
  { id: 'inpulse', label: 'DJControl Inpulse 200 MK2' },
];

/** What the browser would say about an output with this many channels. */
export const probeInfo = (channels: number): ProbeInfo => ({
  sampleRate: 48_000,
  maxChannelCount: channels,
  activeChannelCount: channels,
  baseLatencyMs: 5,
  outputLatencyMs: null,
  strategy: chooseOutputStrategy(channels),
  sinkIdSupported: true,
});

export const audioError = (kind: AudioErrorKind, message = `Failed: ${kind}`): AudioError =>
  appError(kind, message);

/**
 * A silent {@link RoutingProbe} for screen tests. Set the `next...` fields to choose how it
 * behaves, and read `calls` to see what the screen asked of it.
 */
export class FakeRoutingProbe extends RoutingProbe {
  readonly calls: string[] = [];
  nextOpen: Result<ProbeInfo, AudioError> = ok(probeInfo(4));
  nextPlay: Result<undefined, AudioError> = ok(undefined);
  nextLatency: Result<OutputLatency, AudioError> = ok({ baseLatencyMs: 5, outputLatencyMs: 12.34 });

  constructor() {
    super({
      contexts: {
        sinkIdSupported: true,
        create: () => {
          throw new Error('The fake probe never creates an audio context');
        },
      },
      wait: () => Promise.resolve(),
    });
  }

  override open(sinkId?: string) {
    this.calls.push(`open ${sinkId ?? '(default)'}`);
    return Promise.resolve(this.nextOpen);
  }

  override latency() {
    return this.nextLatency;
  }

  override playTone(channelIndex: number) {
    this.calls.push(`tone ${channelIndex}`);
    return this.nextPlay;
  }

  override playPair(pair: ChannelPair) {
    this.calls.push(`pair ${pair}`);
    return this.nextPlay;
  }

  override stop() {
    this.calls.push('stop');
  }

  override close() {
    this.calls.push('close');
    return Promise.resolve();
  }
}

/** A failure to hand to {@link FakeRoutingProbe}. */
export const failure = (kind: AudioErrorKind, message?: string) => err(audioError(kind, message));
