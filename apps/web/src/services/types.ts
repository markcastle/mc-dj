import type { listBrowserAudioOutputs, measureBrowserLoopback, RoutingProbe } from '@mc-dj/audio';
import type { MidiTransport } from '@mc-dj/midi';

/**
 * Everything the Studio screens need from the outside world.
 *
 * Screens never reach for `navigator` or construct hardware objects themselves.
 * They ask for these services through {@link useServices}, so a test can hand
 * them a fake controller or a fake audio output instead.
 */
export interface StudioServices {
  /** The one shared connection to MIDI hardware. */
  readonly midi: MidiTransport;
  /** Makes a fresh audio output probe. The caller owns it and must `close()` it. */
  readonly createRoutingProbe: () => RoutingProbe;
  /** Lists the audio outputs the browser can see. */
  readonly listAudioOutputs: typeof listBrowserAudioOutputs;
  /** Plays a click and listens for it, to measure the full output-to-input round trip. */
  readonly measureLoopback: typeof measureBrowserLoopback;
  /**
   * Asks for microphone access once and releases it straight away. Browsers hide
   * audio device names until a media permission is granted. Resolves to whether it was granted.
   */
  readonly unlockDeviceLabels: () => Promise<boolean>;
  /** The clock, in `performance.now()` milliseconds. Injected so tests control time. */
  readonly now: () => number;
}
