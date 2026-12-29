import { describe, expect, it } from 'vitest';
import { compileProfile } from './compileProfile';
import { encodeLed, initMessages } from './output';
import { emptyProfile, testProfile } from './testProfile';

const compiled = compileProfile(testProfile);

describe('encodeLed', () => {
  it('builds on and off messages on the button channel', () => {
    expect(encodeLed(compiled, 'play', true)).toEqual({
      ok: true,
      value: Uint8Array.of(0x91, 7, 127),
    });
    expect(encodeLed(compiled, 'play', false)).toEqual({
      ok: true,
      value: Uint8Array.of(0x91, 7, 0),
    });
  });

  it.each([
    ['ghost', 'unknownControl'],
    ['plain', 'noLed'],
    ['volume', 'noLed'],
  ])('refuses "%s" with %s', (id, kind) => {
    expect(encodeLed(compiled, id, true)).toMatchObject({ ok: false, error: { kind } });
  });
});

describe('initMessages', () => {
  it('returns the messages as bytes, or nothing when there are none', () => {
    expect(initMessages(testProfile)).toEqual([Uint8Array.of(0xb0, 0x7f, 0x7f)]);
    expect(initMessages(emptyProfile)).toEqual([]);
  });
});
