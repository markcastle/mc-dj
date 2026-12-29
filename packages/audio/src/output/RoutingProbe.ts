import { appError, err, ok, type Result } from '@mc-dj/core';
import { fromThrown, type AudioError } from '../errors';
import { createContextOn, isOnRequestedSink } from './createContext';
import { startContext } from './startContext';
import { chooseOutputStrategy, type OutputStrategy } from './strategy';
import { startTone, TONE_RELEASE_SECONDS, type ToneVoice } from './toneVoice';
import type { AudioContextFactory, AudioContextLike, AudioNodeLike, Wait } from './webAudio';

/** Web Audio does not guarantee more merger inputs than this. */
const MAX_MERGER_INPUTS = 32;

/** The latency the browser reports for an open output. */
export interface OutputLatency {
  /** Delay added by the browser's own buffering. */
  readonly baseLatencyMs: number;
  /**
   * The browser's estimate of the delay from Web Audio to the speaker. It is null when the
   * browser reports nothing or zero, which is normal until some audio has been played.
   */
  readonly outputLatencyMs: number | null;
}

/** What the browser says about an output once it is open. */
export interface ProbeInfo extends OutputLatency {
  readonly sampleRate: number;
  /** The most channels the browser will send to this output. The key number of M0. */
  readonly maxChannelCount: number;
  /** The channels the probe actually opened, and so the valid range for `playTone`. */
  readonly activeChannelCount: number;
  readonly strategy: OutputStrategy;
  /** Whether this browser can aim audio at a chosen output rather than the default one. */
  readonly sinkIdSupported: boolean;
}

/** A stereo pair on the controller: `master` is channels 1-2 and `cue` is channels 3-4. */
export type ChannelPair = 'master' | 'cue';

const PAIR_CHANNELS: Readonly<Record<ChannelPair, readonly number[]>> = {
  master: [0, 1],
  cue: [2, 3],
};

/** What a {@link RoutingProbe} needs from the outside world. */
export interface RoutingProbeDeps {
  readonly contexts: AudioContextFactory;
  readonly wait: Wait;
}

interface Session {
  readonly sinkId: string | undefined;
  readonly context: AudioContextLike;
  readonly merger: AudioNodeLike;
  readonly activeChannelCount: number;
}

/**
 * Answers "which output channels can this browser really reach?".
 *
 * Open an output, read the channel count, then play a tone on each channel and listen for
 * where it comes out. Channel indexes are zero-based, so index 2 is hardware channel 3.
 *
 * Only one tone, or one pair, sounds at a time. The probe can be reopened on another
 * output as often as you like; doing so closes the previous one.
 */
export class RoutingProbe {
  readonly #deps: RoutingProbeDeps;
  #session: Session | undefined;
  #voices: readonly ToneVoice[] = [];
  /** Context time at which the last stopped tone is silent. */
  #silentAt = 0;
  /** Identifies the latest `open()` or `close()`, so an overtaken `open()` can tell. */
  #generation = 0;

  constructor(deps: RoutingProbeDeps) {
    this.#deps = deps;
  }

  /**
   * Opens an output with as many channels as the browser allows.
   *
   * Call it from a click handler, because browsers do not start audio before the user has
   * interacted with the page. Omit `sinkId` (or pass `''` or `'default'`) for the system
   * default output, which also works in browsers that cannot choose outputs.
   */
  async open(sinkId?: string): Promise<Result<ProbeInfo, AudioError>> {
    const generation = ++this.#generation;
    await this.#release();
    if (generation !== this.#generation) return superseded();

    const { contexts, wait } = this.#deps;
    const created = createContextOn(contexts, sinkId);
    if (!created.ok) return created;
    const context = created.value;

    const session = buildSession(context, sinkId);
    if (!session.ok) {
      await closeQuietly(context);
      return session;
    }

    const started = await startContext(context, wait, sinkId);
    if (generation !== this.#generation) {
      await closeQuietly(context);
      return superseded();
    }
    if (!started.ok) {
      await closeQuietly(context);
      return started;
    }

    this.#session = session.value;
    this.#silentAt = 0;
    const { maxChannelCount } = context.destination;
    return ok({
      sampleRate: context.sampleRate,
      maxChannelCount,
      activeChannelCount: session.value.activeChannelCount,
      ...readLatency(context),
      strategy: chooseOutputStrategy(maxChannelCount),
      sinkIdSupported: contexts.sinkIdSupported,
    });
  }

  /**
   * Reads the reported latency again. Worth calling while a tone plays, because the output
   * latency is usually still unknown at the moment `open()` returns.
   */
  latency(): Result<OutputLatency, AudioError> {
    return this.#session === undefined ? notOpen() : ok(readLatency(this.#session.context));
  }

  /** Plays a steady tone on one channel, replacing whatever is sounding. Zero-based. */
  playTone(channelIndex: number): Result<undefined, AudioError> {
    return this.#play([channelIndex]);
  }

  /**
   * Plays both channels of a pair, each at its own pitch, replacing whatever is sounding.
   * Fails with `channelOutOfRange` when the output lacks either channel.
   */
  playPair(pair: ChannelPair): Result<undefined, AudioError> {
    return this.#play(PAIR_CHANNELS[pair]);
  }

  /** Fades out whatever is sounding. Safe to call at any time. */
  stop(): void {
    if (this.#session === undefined || this.#voices.length === 0) return;
    this.#voices.forEach((voice) => voice.stop());
    this.#voices = [];
    this.#silentAt = this.#session.context.currentTime + TONE_RELEASE_SECONDS;
  }

  /** Fades out and releases the output. Safe to call at any time, including twice. */
  async close(): Promise<void> {
    this.#generation++;
    await this.#release();
  }

  #play(channels: readonly number[]): Result<undefined, AudioError> {
    const session = this.#session;
    if (session === undefined) return notOpen();
    const { sinkId, context, merger, activeChannelCount } = session;

    const missing = channels.find(
      (channel) => !Number.isInteger(channel) || channel < 0 || channel >= activeChannelCount,
    );
    if (missing !== undefined) {
      return err(
        appError(
          'channelOutOfRange',
          `Channel ${missing + 1} is not available. This output has ${activeChannelCount} channel(s).`,
        ),
      );
    }
    if (context.state !== 'running') {
      return err(
        appError(
          'notRunning',
          `The audio output has stopped (state: ${context.state}). Check that it is plugged in, then open it again.`,
        ),
      );
    }
    if (!isOnRequestedSink(context, sinkId)) {
      return err(
        appError(
          'outputFailed',
          'The chosen output has gone and the browser switched to the default one. Reconnect it, then open it again.',
        ),
      );
    }

    this.stop();
    const delaySeconds = Math.max(0, this.#silentAt - context.currentTime);
    this.#voices = channels.map((channelIndex) =>
      startTone({ context, merger, channelIndex, delaySeconds }),
    );
    return ok(undefined);
  }

  async #release(): Promise<void> {
    const session = this.#session;
    if (session === undefined) return;
    this.stop();
    this.#session = undefined;
    const fadeSeconds = this.#silentAt - session.context.currentTime;
    if (fadeSeconds > 0) await this.#deps.wait(Math.ceil(fadeSeconds * 1000));
    await closeQuietly(session.context);
  }
}

/** Opens every channel and builds a merger whose input N feeds output channel N. */
const buildSession = (
  context: AudioContextLike,
  sinkId: string | undefined,
): Result<Session, AudioError> => {
  const { destination } = context;
  const activeChannelCount = Math.min(destination.maxChannelCount, MAX_MERGER_INPUTS);
  if (activeChannelCount < 1) {
    return err(appError('contextFailed', 'The audio output reports no channels.'));
  }
  try {
    destination.channelCount = activeChannelCount;
    destination.channelCountMode = 'explicit';
    // "discrete" stops the browser treating four channels as a surround layout and mixing them.
    destination.channelInterpretation = 'discrete';
    const merger = context.createChannelMerger(activeChannelCount);
    merger.connect(destination);
    return ok({ sinkId, context, merger, activeChannelCount });
  } catch (thrown) {
    return err(fromThrown(thrown, 'contextFailed', 'Could not set up the output channels'));
  }
};

const readLatency = ({ baseLatency, outputLatency }: AudioContextLike): OutputLatency => ({
  baseLatencyMs: baseLatency * 1000,
  outputLatencyMs: outputLatency !== undefined && outputLatency > 0 ? outputLatency * 1000 : null,
});

/** Closing can only fail when the context is already closed, which is what we wanted. */
const closeQuietly = async (context: AudioContextLike): Promise<void> => {
  await context.close().catch(() => undefined);
};

const superseded = (): Result<never, AudioError> =>
  err(appError('superseded', 'The output was closed or changed before it finished opening.'));

const notOpen = (): Result<never, AudioError> =>
  err(appError('notOpen', 'Open an audio output first.'));
