import { describe, expect, it, vi } from 'vitest';
import { FakeMidiAccess } from './fakeMidiAccess';

describe('FakeMidiAccess', () => {
  it('announces each port of a controller separately, as a browser does', () => {
    const midi = new FakeMidiAccess();
    const listener = vi.fn();
    midi.addEventListener('statechange', listener);
    const controller = midi.plug({ name: 'Deck' });
    expect(listener).toHaveBeenCalledTimes(2);
    controller.unplug();
    controller.unplug();
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it('refuses to send messages from an unplugged controller', () => {
    const controller = new FakeMidiAccess().plug({ name: 'Deck' });
    controller.unplug();
    expect(() => controller.receive([0x90, 1, 1])).toThrow('no connected input');
  });

  it('throws from an unplugged output, and by default when sends are made to fail', () => {
    const controller = new FakeMidiAccess().plug({ name: 'Deck' });
    controller.failSends();
    expect(() => controller.output?.send(Uint8Array.of(1))).toThrow('Send failed');
    controller.unplug();
    expect(() => controller.output?.send(Uint8Array.of(1))).toThrow('disconnected');
    expect(controller.sent).toEqual([]);
  });
});
