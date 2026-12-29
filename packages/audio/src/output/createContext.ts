import { appError, err, ok, type Result } from '@mc-dj/core';
import { fromThrown, type AudioError } from '../errors';
import type { AudioContextFactory, AudioContextLike } from './webAudio';

/**
 * Returns the id when it names a particular output, or `undefined` when it means the system
 * default (omitted, `''` or `'default'`).
 */
export const explicitSinkId = (sinkId: string | undefined): string | undefined =>
  sinkId === '' || sinkId === 'default' ? undefined : sinkId;

/**
 * Whether a context is still playing through the output that was asked for.
 *
 * When a chosen device is missing or gets unplugged, Chrome quietly moves the context to the
 * default output and keeps it running. Only `sinkId` changes, so that is what we compare.
 * Without this check the probe would describe the wrong device.
 */
export const isOnRequestedSink = (context: AudioContextLike, sinkId?: string): boolean => {
  const chosen = explicitSinkId(sinkId);
  return chosen === undefined || context.sinkId === chosen;
};

/**
 * Creates a context on one output, or on the system default when `sinkId` is omitted,
 * `''` or `'default'`.
 *
 * The sink is given at construction so that the context adopts that device's sample rate.
 * Switching later with `setSinkId()` would keep the default device's rate. A browser that
 * cannot choose outputs would silently ignore the request, so that is checked first.
 */
export const createContextOn = <C extends AudioContextLike>(
  contexts: AudioContextFactory<C>,
  sinkId?: string,
): Result<C, AudioError> => {
  const chosen = explicitSinkId(sinkId);
  if (chosen !== undefined && !contexts.sinkIdSupported) {
    return err(
      appError(
        'sinkIdUnsupported',
        'This browser cannot choose an audio output. Make the controller the system default output instead.',
      ),
    );
  }
  try {
    return ok(contexts.create(chosen === undefined ? {} : { sinkId: chosen }));
  } catch (thrown) {
    return err(fromThrown(thrown, 'contextFailed', 'Could not open the audio output'));
  }
};
