import { appError, describeUnknown, type AppError } from '@mc-dj/core';

/**
 * Every way the audio package can fail for a reason the UI should handle.
 *
 * - `sinkIdUnsupported`: a specific output was requested, but this browser cannot choose outputs.
 * - `contextFailed`: the browser refused to create or configure an audio context.
 * - `startTimeout`: audio never started, usually because the page has not been clicked yet.
 * - `outputFailed`: the output device reported an error, for example because it was unplugged.
 * - `superseded`: a newer `open()` or `close()` replaced this one before it finished.
 * - `notOpen` / `notRunning`: a tone was requested while there is no live output to play it on.
 * - `channelOutOfRange`: the output does not have the requested channel.
 * - `deviceListUnsupported` / `deviceListFailed`: outputs could not be listed.
 * - `notAllowed` / `deviceNotFound` / `captureFailed`: microphone or device access failed.
 * - `emptySamples` / `invalidInput`: the numbers handed to a calculation cannot be used.
 * - `noClearPeak`: the loopback click was not recognisable in the recording.
 */
export type AudioErrorKind =
  | 'sinkIdUnsupported'
  | 'contextFailed'
  | 'startTimeout'
  | 'outputFailed'
  | 'superseded'
  | 'notOpen'
  | 'notRunning'
  | 'channelOutOfRange'
  | 'deviceListUnsupported'
  | 'deviceListFailed'
  | 'notAllowed'
  | 'deviceNotFound'
  | 'captureFailed'
  | 'emptySamples'
  | 'invalidInput'
  | 'noClearPeak';

/** A typed audio failure. Switch on `kind`; `message` can be shown to the user as it is. */
export type AudioError = AppError<AudioErrorKind>;

/**
 * Turns something a browser API threw into an {@link AudioError}.
 *
 * Permission and missing-device failures get their own kinds because the user can fix
 * those. Anything else becomes `fallback`, with `context` explaining what was attempted.
 */
export const fromThrown = (
  thrown: unknown,
  fallback: AudioErrorKind,
  context: string,
): AudioError => {
  const name = thrown instanceof Error ? thrown.name : '';
  if (name === 'NotAllowedError') {
    return appError('notAllowed', `${context}: permission was refused.`, thrown);
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return appError('deviceNotFound', `${context}: the device was not found.`, thrown);
  }
  return appError(fallback, `${context}: ${describeUnknown(thrown)}`, thrown);
};
