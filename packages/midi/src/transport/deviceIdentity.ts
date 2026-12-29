import type { DeviceId } from '../types';
import type { MidiPortLike } from './webMidiLike';

/** How a controller describes itself. Its input and output ports share the same values. */
export interface DeviceIdentity {
  readonly name: string;
  readonly manufacturer: string;
}

/** Reads a port's identity, giving nameless ports a label that can be shown to a person. */
export const identityOf = (port: MidiPortLike): DeviceIdentity => ({
  name: port.name?.trim() || 'Unknown MIDI device',
  manufacturer: port.manufacturer?.trim() ?? '',
});

/** Escapes the characters {@link deviceIdFor} uses as separators, so two ids never collide. */
const escapeSeparators = (text: string): string => text.replace(/[%/#]/g, encodeURIComponent);

/**
 * Builds the id the app uses for a controller, for example
 * `Hercules/DJControl Inpulse 200 MK2`.
 *
 * It comes from the name and manufacturer, not the browser's port id, so settings
 * saved against it still match in the next session. `ordinal` tells identical
 * controllers apart: the first has no suffix, the second ends in `#2`, and so on.
 */
export const deviceIdFor = ({ name, manufacturer }: DeviceIdentity, ordinal: number): DeviceId => {
  const base = `${escapeSeparators(manufacturer)}/${escapeSeparators(name)}`;
  return ordinal === 1 ? base : `${base}#${ordinal}`;
};
