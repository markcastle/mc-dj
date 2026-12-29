import type { Profile } from './schema';

/** The smallest valid profile: no controls and no optional fields. For tests only. */
export const emptyProfile: Profile = {
  schemaVersion: 1,
  id: 'empty',
  name: 'Empty controller',
  match: { namePattern: 'Empty' },
  controls: [],
  bindings: {},
};

/** A small profile with one control of every type. For tests only. */
export const testProfile: Profile = {
  schemaVersion: 1,
  id: 'test',
  name: 'Test controller',
  match: { namePattern: 'Test' },
  shiftChannels: [{ from: 1, to: 4 }],
  init: [[0xb0, 0x7f, 0x7f]],
  controls: [
    { id: 'play', type: 'button', deck: 'A', in: [1, 7], led: { note: 7, on: 127, off: 0 } },
    { id: 'plain', type: 'button', in: [0, 1] },
    { id: 'volume', type: 'absolute', deck: 'A', in: [1, 0] },
    { id: 'tempo', type: 'absolute14', deck: 'A', msb: [1, 8], lsb: [1, 40] },
    { id: 'browse', type: 'relative', in: [0, 1] },
    {
      id: 'jogTop',
      type: 'jog',
      deck: 'A',
      surface: 'top',
      in: [1, 10],
      encoding: 'twosComplement7',
      touch: [1, 8],
      ticksPerRev: 248,
    },
    {
      id: 'jogEdge',
      type: 'jog',
      deck: 'A',
      surface: 'edge',
      in: [1, 9],
      encoding: 'twosComplement7',
      ticksPerRev: 248,
    },
    { id: 'pad2', type: 'pad', deck: 'A', index: 1, in: [6, 1], modes: { hotCue: 0, roll: 16 } },
  ],
  bindings: { play: 'deck.A.togglePlay' },
};
