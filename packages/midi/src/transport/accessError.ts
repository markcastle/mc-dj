import { appError } from '@mc-dj/core';
import type { MidiError } from '../types';

const nameOf = (thrown: unknown): string => (thrown instanceof Error ? thrown.name : '');

/**
 * Turns whatever a failed MIDI access request threw into a {@link MidiError} that
 * can be shown to a person. The original is kept as `cause`.
 *
 * A `TypeError` means `requestMIDIAccess` does not exist, which is how both an
 * unsupported browser and an insecure (non-HTTPS) page look from here.
 */
export const toAccessError = (thrown: unknown): MidiError => {
  switch (nameOf(thrown)) {
    case 'TypeError':
    case 'NotSupportedError':
      return appError(
        'unsupported',
        'This browser cannot talk to MIDI controllers. Use Chrome or Edge over HTTPS.',
        thrown,
      );
    case 'SecurityError':
    case 'NotAllowedError':
      return appError(
        'denied',
        'MIDI access was refused. Allow MIDI devices for this site in the browser settings, then try again.',
        thrown,
      );
    default:
      // For example InvalidStateError, when the operating system's MIDI service will not start.
      return appError(
        'denied',
        'The browser could not open MIDI access. Close other apps using the controller, then try again.',
        thrown,
      );
  }
};
