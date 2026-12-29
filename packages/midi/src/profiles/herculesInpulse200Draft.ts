import type { DeckId } from '@mc-dj/core';
import type { Control, ControlOf, Profile } from '../profile';

/** Nothing here has been confirmed on an Inpulse 200 MK2 yet. */
const UNVERIFIED = { verified: false } as const;

const GLOBAL_CHANNEL = 0;

/** An estimate for the original model. The Studio's jog calibration measures the real value. */
const ESTIMATED_TICKS_PER_REV = 248;

const PAD_MODES = { hotCue: 0x00, roll: 0x10, fx: 0x20, sampler: 0x30 } as const;
const PAD_INDEXES = [0, 1, 2, 3] as const;

const BUTTON_NOTES = {
  play: 0x07,
  cue: 0x06,
  sync: 0x05,
  headphoneCue: 0x0c,
  load: 0x0d,
  vinyl: 0x03,
  loopIn: 0x09,
  loopOut: 0x0a,
} as const;

const KNOB_CCS = { volume: 0x00, filter: 0x01, eqLow: 0x02, eqHigh: 0x04, gain: 0x05 } as const;

interface DeckLayout {
  readonly deck: DeckId;
  readonly channel: number;
  readonly padChannel: number;
}

const DECKS: readonly DeckLayout[] = [
  { deck: 'A', channel: 1, padChannel: 6 },
  { deck: 'B', channel: 2, padChannel: 7 },
];

const deckControls = ({ deck, channel, padChannel }: DeckLayout): readonly Control[] => {
  const common = (name: string) => ({ id: `deck${deck}.${name}`, deck, ...UNVERIFIED });
  const jog = { type: 'jog', encoding: 'twosComplement7' } as const;

  const buttons = Object.entries(BUTTON_NOTES).map(([name, note]): ControlOf<'button'> => ({
    ...common(name),
    type: 'button',
    in: [channel, note],
    led: { note, on: 0x7f, off: 0x00 },
  }));
  const knobs = Object.entries(KNOB_CCS).map(([name, cc]): ControlOf<'absolute'> => ({
    ...common(name),
    type: 'absolute',
    in: [channel, cc],
  }));
  const pads = PAD_INDEXES.map((index): ControlOf<'pad'> => ({
    ...common(`pad${index + 1}`),
    type: 'pad',
    index,
    in: [padChannel, index],
    modes: PAD_MODES,
  }));

  return [
    ...buttons,
    ...knobs,
    { ...common('tempo'), type: 'absolute14', msb: [channel, 0x08], lsb: [channel, 0x28] },
    {
      ...common('jogTop'),
      ...jog,
      surface: 'top',
      in: [channel, 0x0a],
      touch: [channel, 0x08],
      ticksPerRev: ESTIMATED_TICKS_PER_REV,
    },
    {
      ...common('jogEdge'),
      ...jog,
      surface: 'edge',
      in: [channel, 0x09],
      ticksPerRev: ESTIMATED_TICKS_PER_REV,
    },
    ...pads,
  ];
};

const controls: readonly Control[] = [
  { id: 'crossfader', type: 'absolute', in: [GLOBAL_CHANNEL, 0x00], ...UNVERIFIED },
  { id: 'browse', type: 'relative', in: [GLOBAL_CHANNEL, 0x01], ...UNVERIFIED },
  ...DECKS.flatMap(deckControls),
];

/**
 * A starting point for the Hercules DJControl Inpulse 200 MK2.
 *
 * It holds what is known about the ORIGINAL Inpulse 200, so every control is marked
 * `verified: false`. The Diagnostic Studio exists to confirm or correct it, and to find
 * the controls that are missing here.
 *
 * Action ids currently equal control ids because the app has no action catalogue yet.
 */
export const herculesInpulse200Draft: Profile = {
  schemaVersion: 1,
  id: 'hercules-inpulse-200-draft',
  name: 'Hercules DJControl Inpulse 200 (draft)',
  match: { namePattern: 'Inpulse 200' },
  shiftChannels: [
    { from: 0, to: 3 },
    { from: 1, to: 4 },
    { from: 2, to: 5 },
  ],
  // Asks the controller to report the position of every knob and fader.
  init: [[0xb0, 0x7f, 0x7f]],
  controls,
  bindings: Object.fromEntries(controls.map(({ id }) => [id, id])),
};
