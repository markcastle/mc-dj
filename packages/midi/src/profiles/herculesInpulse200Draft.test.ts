import { describe, expect, it } from 'vitest';
import { ProfileDecoder, compileProfile, encodeLed, initMessages, parseProfile } from '../profile';
import { herculesInpulse200Draft as draft } from './herculesInpulse200Draft';

const compiled = compileProfile(draft);
const decode = (...bytes: number[]) =>
  new ProfileDecoder(compiled).decode({ bytes: Uint8Array.from(bytes), timeMs: 0 });

describe('herculesInpulse200Draft', () => {
  it('is a valid profile', () => {
    expect(parseProfile(draft)).toEqual({ ok: true, value: draft });
  });

  it('claims nothing as verified', () => {
    expect(draft.controls.every(({ verified }) => verified === false)).toBe(true);
  });

  it.each([
    [[0x91, 0x07, 0x7f], { controlId: 'deckA.play', deck: 'A', shift: false, pressed: true }],
    [[0x95, 0x06, 0x7f], { controlId: 'deckB.cue', deck: 'B', shift: true, pressed: true }],
    [[0x92, 0x0c, 0x7f], { controlId: 'deckB.headphoneCue' }],
    [[0xb1, 0x04, 0x7f], { controlId: 'deckA.eqHigh', value: 1 }],
    [[0xb0, 0x00, 0x00], { controlId: 'crossfader', value: 0 }],
    [[0xb3, 0x01, 0x7f], { controlId: 'browse', shift: true, ticks: -1 }],
    [[0x92, 0x08, 0x7f], { controlId: 'deckB.jogTop', touched: true }],
    [[0xb1, 0x0a, 0x01], { controlId: 'deckA.jogTop', surface: 'top', ticks: 1 }],
    [[0xb1, 0x09, 0x7f], { controlId: 'deckA.jogEdge', surface: 'edge', ticks: -1 }],
    [[0x97, 0x32, 0x7f], { controlId: 'deckB.pad3', mode: 'sampler', index: 2 }],
  ])('decodes %j', (bytes, expected) => {
    expect(decode(...bytes)).toMatchObject(expected);
  });

  it('pairs the tempo fader from CC 0x08 and 0x28', () => {
    const decoder = new ProfileDecoder(compiled);
    decoder.decode({ bytes: Uint8Array.of(0xb2, 0x08, 0x7f), timeMs: 0 });
    const event = decoder.decode({ bytes: Uint8Array.of(0xb2, 0x28, 0x7f), timeMs: 0 });
    expect(event).toMatchObject({ controlId: 'deckB.tempo', value: 1 });
  });

  it('lights a button with its own note and asks for positions on connect', () => {
    expect(encodeLed(compiled, 'deckB.play', true)).toEqual({
      ok: true,
      value: Uint8Array.of(0x92, 0x07, 0x7f),
    });
    expect(initMessages(draft)).toEqual([Uint8Array.of(0xb0, 0x7f, 0x7f)]);
  });
});
