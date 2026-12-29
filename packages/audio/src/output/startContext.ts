import { appError, err, ok, type Result } from '@mc-dj/core';
import { fromThrown, type AudioError } from '../errors';
import { explicitSinkId, isOnRequestedSink } from './createContext';
import type { AudioContextLike, Wait } from './webAudio';

/** How long to wait for audio to start before telling the user something is wrong. */
export const START_TIMEOUT_MS = 3000;

/**
 * How long to watch a chosen output after starting it. Chrome says "running" first and
 * discovers a missing device a few milliseconds later.
 */
export const SINK_SETTLE_MS = 200;

/**
 * Starts a context and waits until it is really running.
 *
 * `resume()` alone is not enough. Without a user gesture its promise can stay pending for
 * ever, and a bad output device is announced through an `error` event rather than a
 * rejection. Whichever of the three happens first decides the result.
 *
 * Pass the `sinkId` the context was created with, so that a silent fallback to the default
 * output is reported as `outputFailed` rather than mistaken for success.
 */
export const startContext = async (
  context: AudioContextLike,
  wait: Wait,
  sinkId?: string,
): Promise<Result<undefined, AudioError>> => {
  const failed = new Promise<Result<undefined, AudioError>>((resolve) => {
    context.addEventListener('error', () => {
      resolve(err(appError('outputFailed', 'The audio output could not be started.')));
    });
  });

  const resumed = context.resume().then(
    (): Result<undefined, AudioError> =>
      context.state === 'running'
        ? ok(undefined)
        : err(appError('outputFailed', `Audio did not start (state: ${context.state}).`)),
    (thrown: unknown): Result<undefined, AudioError> =>
      err(fromThrown(thrown, 'outputFailed', 'Could not start audio')),
  );

  const timedOut = wait(START_TIMEOUT_MS).then((): Result<undefined, AudioError> =>
    err(appError('startTimeout', 'Audio did not start in time. Click on the page and try again.')),
  );

  const started = await Promise.race([failed, resumed, timedOut]);
  if (!started.ok || explicitSinkId(sinkId) === undefined) return started;

  const settled = wait(SINK_SETTLE_MS).then((): Result<undefined, AudioError> =>
    isOnRequestedSink(context, sinkId)
      ? started
      : err(appError('outputFailed', 'The chosen output is not available. Is it plugged in?')),
  );
  return Promise.race([failed, settled]);
};
