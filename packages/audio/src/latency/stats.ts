import { appError, err, ok, type Result } from '@mc-dj/core';
import type { AudioError } from '../errors';

/** A summary of repeated measurements, in the same unit as the samples. */
export interface SampleSummary {
  readonly count: number;
  readonly min: number;
  readonly median: number;
  /** 95% of samples are at or below this value (nearest-rank, so always a real sample). */
  readonly p95: number;
  readonly max: number;
}

/**
 * Summarises timing measurements.
 *
 * There is no mean on purpose: one long pause would distort it. The median shows what a DJ
 * normally feels and the 95th percentile shows how bad the bad moments are.
 */
export const summariseSamples = (samples: readonly number[]): Result<SampleSummary, AudioError> => {
  if (!samples.every(Number.isFinite)) {
    return err(appError('invalidInput', 'Every measurement must be a finite number.'));
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const count = sorted.length;
  const min = sorted[0];
  const lowerMiddle = sorted[Math.floor((count - 1) / 2)];
  const upperMiddle = sorted[Math.floor(count / 2)];
  const p95 = sorted[Math.ceil(count * 0.95) - 1];
  const max = sorted[count - 1];
  if (
    min === undefined ||
    lowerMiddle === undefined ||
    upperMiddle === undefined ||
    p95 === undefined ||
    max === undefined
  ) {
    return err(appError('emptySamples', 'There are no measurements to summarise yet.'));
  }
  return ok({ count, min, median: lowerMiddle + (upperMiddle - lowerMiddle) / 2, p95, max });
};
