import { type AppError, type Result, appError, err, ok } from '@mc-dj/core';

/** One jog message. A `ControlEvent` of kind `jog` can be passed as it is. */
export interface JogSample {
  readonly ticks: number;
  readonly timeMs: number;
}

/** What a calibration run measured. */
export interface JogCalibration {
  /** Goes into `ticksPerRev` in the profile. */
  readonly ticksPerRev: number;
  /** The fastest movement, averaged over a short window. */
  readonly peakTicksPerSecond: number;
  /** The most ticks packed into one message. Near 63 means the encoding may be saturating. */
  readonly maxTicksPerMessage: number;
}

export type JogCalibrationErrorKind =
  /** The number of revolutions was not a whole number of at least one. */
  | 'invalidRevolutions'
  /** The jog hardly moved, or moved back to where it started. */
  | 'tooLittleData';

export type JogCalibrationError = AppError<JogCalibrationErrorKind>;

/** Below this a jog would be too coarse to scratch with, so the turn was surely incomplete. */
const MIN_TICKS_PER_REV = 16;

/**
 * Speed is averaged over this window. The gap between two neighbouring messages can be
 * close to zero because USB delivers them in batches, which would give absurd peaks.
 */
const SPEED_WINDOW_MS = 50;

const peakSpeed = (samples: readonly JogSample[]): number => {
  let oldest = 0;
  let ticksInWindow = 0;
  let peak = 0;
  for (const { ticks, timeMs } of samples) {
    ticksInWindow += Math.abs(ticks);
    for (
      let first = samples[oldest];
      first !== undefined && first.timeMs <= timeMs - SPEED_WINDOW_MS;
      first = samples[oldest]
    ) {
      ticksInWindow -= Math.abs(first.ticks);
      oldest += 1;
    }
    peak = Math.max(peak, ticksInWindow);
  }
  return (peak * 1000) / SPEED_WINDOW_MS;
};

/**
 * Works out a jog wheel's resolution after someone turned it a known number of times.
 *
 * Net movement is used, so a small correction backwards at the end does not spoil the
 * result, and either direction works. More revolutions reduce the error from not stopping
 * exactly on the mark.
 *
 * @param samples Movements of one surface of one jog, in the order they arrived.
 * @param revolutions How many whole turns were made.
 */
export const calibrateJog = (
  samples: readonly JogSample[],
  revolutions: number,
): Result<JogCalibration, JogCalibrationError> => {
  if (!Number.isInteger(revolutions) || revolutions < 1) {
    return err(appError('invalidRevolutions', 'Enter a whole number of turns, at least one.'));
  }
  const netTicks = Math.abs(samples.reduce((sum, { ticks }) => sum + ticks, 0));
  const ticksPerRev = netTicks / revolutions;
  if (samples.length < 2 || ticksPerRev < MIN_TICKS_PER_REV) {
    return err(
      appError(
        'tooLittleData',
        'The jog wheel hardly moved. Turn it all the way round, in one direction, and try again.',
      ),
    );
  }
  return ok({
    ticksPerRev,
    peakTicksPerSecond: peakSpeed(samples),
    maxTicksPerMessage: samples.reduce((max, { ticks }) => Math.max(max, Math.abs(ticks)), 0),
  });
};
