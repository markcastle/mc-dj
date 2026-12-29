import type { DeviceId } from '../types';
import { deviceIdFor, identityOf } from './deviceIdentity';
import type { MidiPortLike } from './webMidiLike';

/**
 * Decides which {@link DeviceId} each port belongs to, and keeps that decision
 * stable while controllers come and go.
 *
 * This only matters when two identical controllers are attached. Numbering them
 * afresh on every change would rename the second to the first when the first is
 * unplugged, and its messages would reach the wrong deck. Instead each id is a slot:
 * a port keeps its slot while connected, and a port the browser has not seen before
 * takes the lowest slot that no connected port is using.
 *
 * Use one instance for inputs and another for outputs.
 */
export class PortSlots {
  /** The browser port id that last used each slot, kept after an unplug. */
  readonly #occupants = new Map<DeviceId, string>();

  /** Maps every connected port to its device id. Call with all ports of one direction. */
  assign<P extends MidiPortLike>(ports: Iterable<P>): ReadonlyMap<DeviceId, P> {
    const connected = [...ports].filter((port) => port.state === 'connected');
    const connectedIds = new Set(connected.map((port) => port.id));
    return new Map(connected.map((port) => [this.#claimSlot(port, connectedIds), port]));
  }

  #claimSlot(port: MidiPortLike, connectedIds: ReadonlySet<string>): DeviceId {
    const identity = identityOf(port);
    let vacant: DeviceId | undefined;
    // Slots fill in order and are never deleted, so the first unused one ends the search.
    for (let ordinal = 1; ; ordinal += 1) {
      const slot = deviceIdFor(identity, ordinal);
      const occupant = this.#occupants.get(slot);
      if (occupant === port.id) return slot;
      if (occupant === undefined) {
        const claimed = vacant ?? slot;
        this.#occupants.set(claimed, port.id);
        return claimed;
      }
      if (!connectedIds.has(occupant)) vacant ??= slot;
    }
  }
}
