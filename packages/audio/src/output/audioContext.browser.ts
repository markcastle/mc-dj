import type { AudioContextFactory, Wait } from './webAudio';

/** Real audio contexts, behind the interface that the rest of the package depends on. */
export const browserAudioContexts: AudioContextFactory<AudioContext> = {
  get sinkIdSupported() {
    return typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype;
  },
  create: ({ sinkId }) => {
    // TypeScript's DOM typings do not include the `sinkId` option yet, hence the wider type.
    const options: AudioContextOptions & { sinkId?: string } = {
      latencyHint: 'interactive',
      ...(sinkId === undefined ? {} : { sinkId }),
    };
    return new AudioContext(options);
  },
};

/** {@link Wait} backed by a real timer. */
export const browserWait: Wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
