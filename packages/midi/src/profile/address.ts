/** The two MIDI message families a control can use. */
export type AddressType = 'note' | 'controlChange';

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const CONTROL_CHANGE = 0xb0;

/**
 * Folds Note Off into Note On.
 *
 * Controllers may report a release as Note Off or as Note On with velocity zero.
 * Both belong to the same button, so both must lead to the same address.
 */
export const normaliseStatus = (status: number): number =>
  (status & 0xf0) === NOTE_OFF ? NOTE_ON | (status & 0x0f) : status;

/** Names the message family of a status byte, or null when no profile control can use it. */
export const addressTypeOf = (status: number): AddressType | null => {
  const family = normaliseStatus(status) & 0xf0;
  if (family === NOTE_ON) return 'note';
  return family === CONTROL_CHANGE ? 'controlChange' : null;
};

/** Packs (status, data1) into one number so that a single `Map` lookup finds the control. */
export const addressKey = (status: number, data1: number): number =>
  (normaliseStatus(status) << 8) | data1;

/** The key for a profile address, before any message has been received. */
export const keyFor = (type: AddressType, channel: number, number: number): number =>
  addressKey((type === 'note' ? NOTE_ON : CONTROL_CHANGE) | channel, number);

/** True for a Note On that really is a press, rather than a release in disguise. */
export const isPress = (status: number, velocity: number): boolean =>
  (status & 0xf0) === NOTE_ON && velocity > 0;
