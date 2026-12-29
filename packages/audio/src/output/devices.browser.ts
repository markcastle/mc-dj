import type { Result } from '@mc-dj/core';
import type { AudioError } from '../errors';
import { listAudioOutputs, type AudioOutputList } from './devices';

/** {@link listAudioOutputs} wired to this browser's `navigator.mediaDevices`. */
export const listBrowserAudioOutputs = (): Promise<Result<AudioOutputList, AudioError>> => {
  // Typed as always present, but undefined on insecure pages.
  const mediaDevices = navigator.mediaDevices as MediaDevices | undefined;
  return listAudioOutputs(mediaDevices && (() => mediaDevices.enumerateDevices()));
};
