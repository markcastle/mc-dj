import { err, appError } from '@mc-dj/core';
import { WebMidiTransport } from '@mc-dj/midi';
import { FakeMidiAccess } from '@mc-dj/midi/testing';
import type { StudioServices } from './types';

/** What {@link createTestServices} hands back: the services plus the fake controller bench behind them. */
export interface TestServices {
  readonly services: StudioServices;
  /** Plug in fake controllers and send fake messages through this. */
  readonly midiAccess: FakeMidiAccess;
}

/**
 * Services for component tests. MIDI is a real transport over a {@link FakeMidiAccess};
 * audio features report "unavailable" unless the test overrides them.
 *
 * @example
 * const { services, midiAccess } = createTestServices({ now: () => 1000 });
 * const controller = midiAccess.plug({ name: 'DJControl Inpulse 200 MK2' });
 */
export function createTestServices(overrides: Partial<StudioServices> = {}): TestServices {
  const midiAccess = new FakeMidiAccess();
  const unavailable = () =>
    Promise.resolve(err(appError('unsupported' as never, 'Not available in this test')));
  const services: StudioServices = {
    midi: new WebMidiTransport(midiAccess.requestAccess),
    createRoutingProbe: () => {
      throw new Error('createRoutingProbe was not provided to createTestServices');
    },
    listAudioOutputs: unavailable,
    measureLoopback: unavailable,
    unlockDeviceLabels: () => Promise.resolve(false),
    now: () => 0,
    ...overrides,
  };
  return { services, midiAccess };
}
