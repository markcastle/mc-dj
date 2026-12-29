import type { CompiledProfile } from '@mc-dj/midi';

/** What the profile knows about one message, judged by its address alone. */
export type Identity =
  | {
      readonly kind: 'control';
      readonly controlId: string;
      readonly shift: boolean;
      /** True for one half of a 14-bit value, which means nothing until the other half arrives. */
      readonly half: boolean;
    }
  | { readonly kind: 'unknown' };

const UNKNOWN: Identity = { kind: 'unknown' };

/**
 * Folds Note Off into Note On, so that pressing and releasing a button give one address.
 * The profile's routes are keyed the same way.
 */
export const foldNoteOff = (status: number): number =>
  (status & 0xf0) === 0x80 ? 0x90 | (status & 0x0f) : status;

/**
 * Finds the control a message belongs to.
 *
 * Unlike `ProfileDecoder` this keeps no state, so any message from the log can be looked up at
 * any time, and half of a 14-bit value is still named instead of looking unknown.
 */
export const identify = (compiled: CompiledProfile, bytes: Uint8Array): Identity => {
  const [status, number, value] = bytes;
  if (bytes.length !== 3 || status === undefined || number === undefined) return UNKNOWN;
  if (value === undefined || value > 127) return UNKNOWN;
  const route = compiled.routes.get((foldNoteOff(status) << 8) | number);
  if (route === undefined) return UNKNOWN;
  return {
    kind: 'control',
    controlId: route.control.id,
    shift: route.shift,
    half: route.role === 'msb' || route.role === 'lsb',
  };
};
