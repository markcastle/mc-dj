import type { DeviceChange, DeviceId, MidiDevice } from '../types';
import { identityOf } from './deviceIdentity';
import type { MidiInputLike, MidiOutputLike } from './webMidiLike';

/** A device the app knows about, together with the browser ports behind it. */
export interface ConnectedDevice {
  readonly device: MidiDevice;
  readonly input: MidiInputLike | undefined;
  readonly output: MidiOutputLike | undefined;
}

/** Every connected device at one moment, by id. */
export type DeviceSnapshot = ReadonlyMap<DeviceId, ConnectedDevice>;

/** Joins inputs and outputs that share a device id into one device each. */
export const pairPorts = (
  inputs: ReadonlyMap<DeviceId, MidiInputLike>,
  outputs: ReadonlyMap<DeviceId, MidiOutputLike>,
): DeviceSnapshot => {
  const snapshot = new Map<DeviceId, ConnectedDevice>();
  for (const [id, port] of [...inputs, ...outputs]) {
    const input = inputs.get(id);
    const output = outputs.get(id);
    const device: MidiDevice = {
      id,
      ...identityOf(port),
      hasInput: input !== undefined,
      hasOutput: output !== undefined,
    };
    snapshot.set(id, { device, input, output });
  }
  return snapshot;
};

const gainedPort = (before: MidiDevice, after: MidiDevice): boolean =>
  (after.hasInput && !before.hasInput) || (after.hasOutput && !before.hasOutput);

/**
 * Works out what to tell the app after ports changed.
 *
 * Browsers announce a controller's input and output separately. So a device is
 * reported as `connected` when its first port appears, and again, with the fuller
 * description, when its second port does. That second report is the moment LEDs
 * become usable. Losing one of two ports is not reported, because it is normally
 * the first half of an unplug and `disconnected` follows.
 */
export const diffSnapshots = (before: DeviceSnapshot, after: DeviceSnapshot): DeviceChange[] => {
  const changes: DeviceChange[] = [];
  for (const [id, { device }] of before) {
    if (!after.has(id)) changes.push({ kind: 'disconnected', device });
  }
  for (const [id, { device }] of after) {
    const previous = before.get(id);
    if (previous === undefined || gainedPort(previous.device, device)) {
      changes.push({ kind: 'connected', device });
    }
  }
  return changes;
};
