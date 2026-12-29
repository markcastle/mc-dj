/**
 * Writes bytes the way MIDI documentation does, for example `91 07 7F`, so what the
 * monitor shows can be compared directly with a controller's manual.
 */
export const formatHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).toUpperCase().padStart(2, '0')).join(' ');
