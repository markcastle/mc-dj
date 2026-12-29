import { describe, expect, it, vi } from 'vitest';
import { FakeMidiAccess } from '../testing';
import type { DeviceChange, RawMidi } from '../types';
import { WebMidiTransport } from './webMidiTransport';

const HERCULES = { name: 'DJControl Inpulse 200 MK2', manufacturer: 'Hercules' };
const HERCULES_ID = 'Hercules/DJControl Inpulse 200 MK2';
const PRESS = [0x91, 0x07, 0x7f];

const setUp = () => {
  const midi = new FakeMidiAccess();
  const transport = new WebMidiTransport(midi.requestAccess);
  const changes: DeviceChange[] = [];
  transport.onDeviceChange((change) => changes.push(change));
  const listen = (id: string): RawMidi[] => {
    const received: RawMidi[] = [];
    transport.onMessage(id, (message) => received.push(message));
    return received;
  };
  return { midi, transport, changes, listen };
};

describe('connect', () => {
  it('lists controllers that are already plugged in, without announcing them', async () => {
    const { midi, transport, changes } = setUp();
    midi.plug(HERCULES);
    expect(transport.devices()).toEqual([]);

    expect(await transport.connect()).toEqual({ ok: true, value: undefined });

    expect(transport.devices()).toEqual([
      { id: HERCULES_ID, ...HERCULES, hasInput: true, hasOutput: true },
    ]);
    expect(changes).toEqual([]);
  });

  it('asks only once, even when called again while waiting', async () => {
    const { midi, transport } = setUp();
    await Promise.all([transport.connect(), transport.connect()]);
    await transport.connect();
    expect(midi.accessRequests).toBe(1);
  });

  it.each([
    ['unsupported', new TypeError('requestMIDIAccess is not a function')],
    ['unsupported', new DOMException('', 'NotSupportedError')],
    ['denied', new DOMException('', 'SecurityError')],
    ['denied', new DOMException('', 'NotAllowedError')],
    ['denied', new DOMException('', 'InvalidStateError')],
  ])('reports %s for %s', async (kind, cause) => {
    const { midi, transport } = setUp();
    midi.failAccess(cause);
    expect(await transport.connect()).toMatchObject({ ok: false, error: { kind, cause } });
  });

  it('reports a typed error even when something other than an Error is thrown', async () => {
    const transport = new WebMidiTransport(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- imitates a misbehaving browser
      throw 'nope';
    });
    expect(await transport.connect()).toMatchObject({ ok: false, error: { kind: 'denied' } });
  });

  it('can be retried after a refusal', async () => {
    const { midi, transport } = setUp();
    midi.failAccess();
    expect((await transport.connect()).ok).toBe(false);
    midi.allowAccess();
    expect((await transport.connect()).ok).toBe(true);
  });
});

describe('plugging and unplugging', () => {
  it('announces a controller, again once its output is ready, then its departure', async () => {
    const { midi, transport, changes } = setUp();
    await transport.connect();

    const controller = midi.plug(HERCULES);
    expect(changes).toMatchObject([
      { kind: 'connected', device: { id: HERCULES_ID, hasInput: true, hasOutput: false } },
      { kind: 'connected', device: { id: HERCULES_ID, hasInput: true, hasOutput: true } },
    ]);

    changes.length = 0;
    controller.unplug();
    expect(changes).toMatchObject([{ kind: 'disconnected', device: { id: HERCULES_ID } }]);
    expect(transport.devices()).toEqual([]);
  });

  it('stops announcing after unsubscribe', async () => {
    const { midi, transport } = setUp();
    await transport.connect();
    const listener = vi.fn();
    transport.onDeviceChange(listener)();
    midi.plug(HERCULES);
    expect(listener).not.toHaveBeenCalled();
  });

  it('labels a controller that gives no name', async () => {
    const { midi, transport } = setUp();
    midi.plug({ name: null });
    await transport.connect();
    expect(transport.devices()).toMatchObject([{ name: 'Unknown MIDI device', manufacturer: '' }]);
  });
});

describe('onMessage', () => {
  it('delivers bytes and receipt time from the chosen controller only', async () => {
    const { midi, transport, listen } = setUp();
    const hercules = midi.plug(HERCULES);
    const other = midi.plug({ name: 'Keyboard' });
    await transport.connect();
    const received = listen(HERCULES_ID);

    other.receive([0x90, 1, 1], 5);
    hercules.receive(PRESS, 12.5);
    hercules.receive(null);

    expect(received).toEqual([{ bytes: Uint8Array.from(PRESS), timeMs: 12.5 }]);
  });

  it('stops after unsubscribe', async () => {
    const { midi, transport } = setUp();
    const controller = midi.plug(HERCULES);
    await transport.connect();
    const listener = vi.fn();
    const stop = transport.onMessage(HERCULES_ID, listener);
    stop();
    stop();
    controller.receive(PRESS);
    expect(listener).not.toHaveBeenCalled();
  });

  it.each([false, true])('survives a replug (new port ids: %s)', async (newPortIds) => {
    const { midi, transport, listen } = setUp();
    const received = listen(HERCULES_ID); // before connecting, to show that works too
    await transport.connect();
    const controller = midi.plug(HERCULES);
    controller.receive(PRESS, 1);
    controller.unplug();
    controller.replug({ newPortIds });
    controller.receive(PRESS, 2);
    expect(received.map(({ timeMs }) => timeMs)).toEqual([1, 2]);
  });
});

describe('two identical controllers', () => {
  it('keeps them apart, even after the first is unplugged and replaced', async () => {
    const { midi, transport, listen } = setUp();
    const first = midi.plug(HERCULES);
    const second = midi.plug(HERCULES);
    await transport.connect();
    const ids = () => transport.devices().map(({ id }) => id);
    expect(ids()).toEqual([HERCULES_ID, `${HERCULES_ID}#2`]);
    const fromFirst = listen(HERCULES_ID);
    const fromSecond = listen(`${HERCULES_ID}#2`);

    first.unplug();
    expect(ids()).toEqual([`${HERCULES_ID}#2`]);
    second.receive(PRESS, 1);
    first.replug({ newPortIds: true });
    first.receive(PRESS, 2);

    expect(fromFirst.map(({ timeMs }) => timeMs)).toEqual([2]);
    expect(fromSecond.map(({ timeMs }) => timeMs)).toEqual([1]);
    transport.send(`${HERCULES_ID}#2`, Uint8Array.of(0x90, 1, 1));
    expect(first.sent).toHaveLength(0);
    expect(second.sent).toHaveLength(1);
  });
});

describe('send', () => {
  it('reaches the controller', async () => {
    const { midi, transport } = setUp();
    const controller = midi.plug(HERCULES);
    await transport.connect();
    expect(transport.send(HERCULES_ID, Uint8Array.from(PRESS)).ok).toBe(true);
    expect(controller.sent).toEqual([Uint8Array.from(PRESS)]);
  });

  it('explains an unknown controller', () => {
    const { transport } = setUp();
    expect(transport.send('nobody', Uint8Array.from(PRESS))).toMatchObject({
      error: { kind: 'deviceNotFound' },
    });
  });

  it('explains a controller with no output', async () => {
    const { midi, transport } = setUp();
    midi.plug({ ...HERCULES, hasOutput: false });
    await transport.connect();
    expect(transport.send(HERCULES_ID, Uint8Array.from(PRESS))).toMatchObject({
      error: { kind: 'noOutput' },
    });
  });

  it('works for a controller with only an output', async () => {
    const { midi, transport } = setUp();
    midi.plug({ ...HERCULES, hasInput: false });
    await transport.connect();
    expect(transport.devices()).toMatchObject([{ hasInput: false, hasOutput: true }]);
    expect(transport.send(HERCULES_ID, Uint8Array.from(PRESS)).ok).toBe(true);
  });

  it('reports a browser failure with its cause, and recovers', async () => {
    const { midi, transport } = setUp();
    const controller = midi.plug(HERCULES);
    await transport.connect();
    const cause = new Error('busy');
    controller.failSends(cause);
    expect(transport.send(HERCULES_ID, Uint8Array.from(PRESS))).toMatchObject({
      error: { kind: 'sendFailed', cause },
    });
    controller.allowSends();
    expect(transport.send(HERCULES_ID, Uint8Array.from(PRESS)).ok).toBe(true);
  });
});
