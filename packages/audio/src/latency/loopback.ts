import { appError, err, ok, type Result } from '@mc-dj/core';
import type { AudioError } from '../errors';

/** Below this similarity, a match is more likely to be noise than the click. */
export const DEFAULT_MIN_CONFIDENCE = 0.5;

/** A second match this close in strength to the best one makes the answer ambiguous. */
const AMBIGUITY_RATIO = 0.9;

/** Windows holding less than this share of the total energy are treated as silence. */
const SILENCE_SHARE = 1e-9;

/** A recording of the click, plus what is needed to interpret it. */
export interface LoopbackRecording {
  readonly recording: Float32Array;
  readonly sampleRate: number;
  /** The click exactly as it was played. */
  readonly template: Float32Array;
  /** Index in `recording` at which the click was sent to the output. Defaults to 0. */
  readonly emittedAtSample?: number;
}

/** Tuning for {@link estimateLoopbackDelay}. */
export interface LoopbackOptions {
  /** From 0 to 1. Defaults to {@link DEFAULT_MIN_CONFIDENCE}. */
  readonly minConfidence?: number;
}

/** Where the click was found. */
export interface LoopbackEstimate {
  /** The full round trip: output delay, plus input delay, plus travel through the air. */
  readonly delayMs: number;
  readonly delaySamples: number;
  /** Similarity between the click and what was heard: 1 is identical in shape, 0 unrelated. */
  readonly confidence: number;
}

interface Match {
  readonly lag: number;
  readonly strength: number;
}

/**
 * Finds the click in a recording by cross-correlation and returns how late it arrived.
 *
 * The template is slid along the recording, and the strongest match (of either polarity,
 * as some inputs invert the signal) is taken as the arrival. That match is accepted only if it
 * has the click's shape and clearly beats every other position. A loud bang or a constant
 * hum therefore gives `noClearPeak` rather than a confident wrong number.
 */
export const estimateLoopbackDelay = (
  { recording, sampleRate, template, emittedAtSample = 0 }: LoopbackRecording,
  { minConfidence = DEFAULT_MIN_CONFIDENCE }: LoopbackOptions = {},
): Result<LoopbackEstimate, AudioError> => {
  const templateEnergy = energyOf(template);
  const lastLag = recording.length - template.length;
  if (
    !(sampleRate > 0) ||
    !(templateEnergy > 0) ||
    !Number.isInteger(emittedAtSample) ||
    emittedAtSample < 0 ||
    emittedAtSample > lastLag
  ) {
    return err(
      appError('invalidInput', 'The recording is too short, or the click or timing is not usable.'),
    );
  }

  const strengths = new Float64Array(lastLag - emittedAtSample + 1);
  for (let index = 0; index < strengths.length; index++) {
    strengths[index] = Math.abs(dotAt(recording, template, emittedAtSample + index));
  }

  const best = strongest(strengths, () => true);
  const rival = strongest(strengths, (lag) => Math.abs(lag - best.lag) >= template.length);

  const windowStart = emittedAtSample + best.lag;
  const windowEnergy = energyOf(recording.subarray(windowStart, windowStart + template.length));
  const audible = windowEnergy > energyOf(recording) * SILENCE_SHARE;
  const confidence = audible
    ? Math.min(1, best.strength / Math.sqrt(templateEnergy * windowEnergy))
    : 0;

  if (!(confidence >= minConfidence) || rival.strength > best.strength * AMBIGUITY_RATIO) {
    return err(
      appError(
        'noClearPeak',
        'The click could not be picked out of the recording. Turn the volume up, move the microphone closer and try again somewhere quiet.',
      ),
    );
  }
  return ok({ delayMs: (best.lag / sampleRate) * 1000, delaySamples: best.lag, confidence });
};

const energyOf = (signal: Float32Array): number =>
  signal.reduce((total, sample) => total + sample * sample, 0);

const dotAt = (recording: Float32Array, template: Float32Array, lag: number): number =>
  template.reduce((total, sample, index) => total + sample * (recording[lag + index] ?? 0), 0);

const strongest = (strengths: Float64Array, eligible: (lag: number) => boolean): Match =>
  strengths.reduce<Match>(
    (best, strength, lag) => (strength > best.strength && eligible(lag) ? { lag, strength } : best),
    { lag: 0, strength: 0 },
  );
