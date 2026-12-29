import type { MidiTransport } from '../types';
import { WebMidiTransport } from './webMidiTransport';

/**
 * The real transport, for the app's composition root. Creating it does not prompt:
 * the browser asks for permission when `connect()` is called.
 *
 * Where Web MIDI is missing, the call below throws a `TypeError`, which `connect()`
 * reports as `unsupported`.
 */
export const createBrowserMidiTransport = (): MidiTransport =>
  new WebMidiTransport(async () => navigator.requestMIDIAccess({ sysex: false }));
