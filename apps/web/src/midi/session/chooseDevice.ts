import type { DeviceId, MidiDevice } from '@mc-dj/midi';

const isInpulse = ({ name }: MidiDevice): boolean => /inpulse/i.test(name);

/**
 * Decides which device to test after something was plugged in or unplugged.
 *
 * An Inpulse always wins over other devices. Once one is selected it stays selected even while
 * unplugged, so a loose cable does not throw away a half finished test. The same goes for
 * any device the person picked by hand (`pinned`).
 */
export const chooseDevice = (
  devices: readonly MidiDevice[],
  selected: MidiDevice | null,
  pinned: boolean,
): DeviceId | null => {
  if (selected && (pinned || isInpulse(selected))) return selected.id;
  const inpulse = devices.find(isInpulse);
  if (inpulse) return inpulse.id;
  if (selected && devices.some(({ id }) => id === selected.id)) return selected.id;
  return devices[0]?.id ?? selected?.id ?? null;
};
