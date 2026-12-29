import {
  createBrowserRoutingProbe,
  listBrowserAudioOutputs,
  measureBrowserLoopback,
} from '@mc-dj/audio';
import { createBrowserMidiTransport } from '@mc-dj/midi';
import type { StudioServices } from './services';

/**
 * The one place where real browser-backed services are created and wired together.
 * Everything else receives them through `ServicesContext`.
 */
export function createServices(): StudioServices {
  return {
    midi: createBrowserMidiTransport(),
    createRoutingProbe: createBrowserRoutingProbe,
    listAudioOutputs: listBrowserAudioOutputs,
    measureLoopback: measureBrowserLoopback,
    unlockDeviceLabels: async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
        return true;
      } catch {
        return false;
      }
    },
    now: () => performance.now(),
  };
}
