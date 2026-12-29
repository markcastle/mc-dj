import { describe, expect, it, vi } from 'vitest';
import { createTestServices } from '../../services/testServices';
import { createBench, INPULSE } from '../testBench';
import { midiSessionFor } from './useMidiSession';

const INIT = Uint8Array.of(0xb0, 0x7f, 0x7f);

const connected = async () => {
  const bench = createBench();
  const controller = bench.midiAccess.plug(INPULSE);
  await bench.session.connect();
  return { ...bench, controller, state: () => bench.session.state.getState() };
};

describe('MidiSession', () => {
  it('finds a controller that was already plugged in and asks for its positions once', async () => {
    const { controller, state } = await connected();
    expect(state()).toMatchObject({
      connection: { phase: 'connected' },
      selected: { name: INPULSE.name },
      present: true,
      startupProblem: null,
    });
    expect(controller.sent).toEqual([INIT]);
  });

  it('asks once more after a replug, although the plug is announced twice', async () => {
    const { controller, state } = await connected();
    controller.receive([0x91, 7, 127]);
    controller.unplug();
    expect(state()).toMatchObject({ present: false, selected: { name: INPULSE.name } });
    controller.replug();
    expect(state().present).toBe(true);
    expect(state().devices).toHaveLength(1);
    expect(controller.sent).toEqual([INIT, INIT]);
    controller.receive([0x91, 7, 0]);
    expect(state().leds.log).toHaveLength(2);
  });

  it('keeps results through a replug', async () => {
    const { controller, clock, state } = await connected();
    controller.receive([0x91, 7, 127]);
    controller.unplug();
    controller.replug();
    controller.receive([0x91, 7, 0]);
    clock.advance(100);
    expect(state().checklist.coverage.passed).toBe(1);
  });

  it('does not join halves of a value across a replug', async () => {
    const { controller, clock, state } = await connected();
    controller.receive([0xb1, 0x08, 127]);
    controller.unplug();
    controller.replug();
    controller.receive([0xb1, 0x28, 127]);
    clock.advance(100);
    expect(state().checklist.last).toBeNull();
  });

  it('merges a burst of messages into one update, then notices silence', async () => {
    const { controller, clock, session, state } = await connected();
    const listener = vi.fn();
    session.state.subscribe(listener);
    for (let index = 0; index < 500; index += 1) controller.receive([0xb1, 0x0a, 1]);
    expect(listener).not.toHaveBeenCalled();
    clock.advance(100);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(state().traffic).toMatchObject({ messageCount: 500, perSecond: 500 });
    clock.advance(2000);
    expect(state().traffic).toMatchObject({ perSecond: 0, peakPerSecond: 500 });
    const updates = listener.mock.calls.length;
    clock.advance(10_000);
    expect(listener).toHaveBeenCalledTimes(updates);
  });

  it('starts afresh and stops listening to the old device when another is selected', async () => {
    const { controller, midiAccess, clock, session, state } = await connected();
    const synth = midiAccess.plug({ name: 'Synth' });
    controller.receive([0x91, 7, 127]);
    clock.advance(100);
    session.jogs.start('A');
    const other = state().devices.find(({ name }) => name === 'Synth');
    session.select(other?.id ?? '');
    controller.receive([0x91, 7, 0]);
    clock.advance(100);
    expect(state()).toMatchObject({
      selected: { name: 'Synth' },
      traffic: { messageCount: 0 },
      jogs: { A: { phase: 'idle' } },
      checklist: { coverage: { passed: 0 }, last: null },
    });
    synth.receive([0x91, 7, 127]);
    clock.advance(100);
    expect(state().traffic.messageCount).toBe(1);
  });

  it('says when the positions could not be asked for', async () => {
    const { midiAccess, session } = createBench();
    midiAccess.plug(INPULSE).failSends();
    await session.connect();
    expect(session.state.getState().startupProblem).toContain('could not send');
  });
});

it('keeps one session for each set of services', () => {
  const { services } = createTestServices();
  expect(midiSessionFor(services)).toBe(midiSessionFor(services));
  expect(midiSessionFor(createTestServices().services)).not.toBe(midiSessionFor(services));
});
