import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compileProfile } from './compileProfile';
import type { ControlEvent } from './controlEvent';
import { ProfileDecoder } from './ProfileDecoder';
import { testProfile } from './testProfile';

const compiled = compileProfile(testProfile);
const message = (bytes: readonly number[], timeMs = 5) => ({
  bytes: Uint8Array.from(bytes),
  timeMs,
});
const decodeOnce = (...bytes: number[]) => new ProfileDecoder(compiled).decode(message(bytes));

describe('ProfileDecoder', () => {
  it('decodes button presses and both styles of release', () => {
    const base = { controlId: 'play', deck: 'A', shift: false, timeMs: 5, kind: 'button' };
    expect(decodeOnce(0x91, 7, 127)).toEqual({ ...base, pressed: true });
    expect(decodeOnce(0x91, 7, 0)).toEqual({ ...base, pressed: false });
    expect(decodeOnce(0x81, 7, 64)).toEqual({ ...base, pressed: false });
  });

  it('marks messages from the Shift channel', () => {
    expect(decodeOnce(0x94, 7, 127)).toMatchObject({ controlId: 'play', shift: true });
  });

  it('leaves out deck for shared controls', () => {
    expect(decodeOnce(0x90, 1, 127)).not.toHaveProperty('deck');
  });

  it('scales absolute controls to 0..1', () => {
    expect(decodeOnce(0xb1, 0, 0)).toMatchObject({ kind: 'absolute', value: 0 });
    expect(decodeOnce(0xb1, 0, 127)).toMatchObject({ kind: 'absolute', value: 1 });
  });

  it.each([
    [1, 1],
    [63, 63],
    [64, -64],
    [127, -1],
  ])('decodes relative byte %i as %i ticks', (byte, ticks) => {
    expect(decodeOnce(0xb0, 1, byte)).toMatchObject({ kind: 'relative', ticks });
  });

  it('decodes jog turns and touch', () => {
    expect(decodeOnce(0xb1, 10, 1)).toMatchObject({ kind: 'jog', surface: 'top', ticks: 1 });
    expect(decodeOnce(0xb1, 9, 127)).toMatchObject({ kind: 'jog', surface: 'edge', ticks: -1 });
    expect(decodeOnce(0x91, 8, 127)).toMatchObject({ kind: 'touch', touched: true });
    expect(decodeOnce(0x91, 8, 0)).toMatchObject({ kind: 'touch', touched: false });
  });

  it('decodes a pad in each mode', () => {
    const pad = { controlId: 'pad2', kind: 'pad', index: 1, pressed: true };
    expect(decodeOnce(0x96, 0x01, 127)).toMatchObject({ ...pad, mode: 'hotCue' });
    expect(decodeOnce(0x96, 0x11, 127)).toMatchObject({ ...pad, mode: 'roll' });
  });

  it('returns null for unknown, short, long and malformed messages', () => {
    expect(decodeOnce(0x91, 99, 127)).toBeNull();
    expect(decodeOnce()).toBeNull();
    expect(decodeOnce(0x91, 7)).toBeNull();
    expect(decodeOnce(0x91, 7, 127, 0)).toBeNull();
    expect(decodeOnce(0xb1, 0, 200)).toBeNull();
  });

  it('never throws, and keeps values in range, for arbitrary bytes', async () => {
    const bytes = fc.oneof(
      fc.uint8Array({ maxLength: 6 }),
      fc
        .tuple(fc.constantFrom(0x81, 0x91, 0x94, 0x96, 0xb0, 0xb1, 0xb4), fc.nat(41), fc.nat(255))
        .map((triple) => Uint8Array.from(triple)),
    );
    await fc.assert(
      fc.property(fc.array(fc.record({ bytes, timeMs: fc.double() })), (messages) => {
        const decoder = new ProfileDecoder(compiled);
        for (const event of messages.map((each) => decoder.decode(each))) {
          if (event?.kind !== 'absolute') continue;
          expect(event.value).toBeGreaterThanOrEqual(0);
          expect(event.value).toBeLessThanOrEqual(1);
        }
      }),
    );
  });
});

describe('14-bit pairing', () => {
  const MSB = [0xb1, 8] as const;
  const LSB = [0xb1, 40] as const;
  const values = (events: readonly (ControlEvent | null)[]) =>
    events.flatMap((event) => (event?.kind === 'absolute' ? [event.value] : []));

  it('gives the same values whichever half arrives first', async () => {
    const position = fc.nat(0x3fff);
    await fc.assert(
      fc.property(fc.array(position, { minLength: 1 }), (positions) => {
        const run = (msbFirst: boolean) => {
          const decoder = new ProfileDecoder(compiled);
          return values(
            positions.flatMap((value) => {
              const msb = message([...MSB, value >> 7]);
              const lsb = message([...LSB, value & 0x7f]);
              return (msbFirst ? [msb, lsb] : [lsb, msb]).map((each) => decoder.decode(each));
            }),
          );
        };
        const expected = positions.map((value) => value / 0x3fff);
        expect(run(true)).toEqual(expected);
        expect(run(false)).toEqual(expected);
      }),
    );
  });

  it('stays silent until both halves have been seen', () => {
    const decoder = new ProfileDecoder(compiled);
    expect(decoder.decode(message([...MSB, 64]))).toBeNull();
    expect(decoder.decode(message([...MSB, 65]))).toBeNull();
  });

  it('keeps moving when only one half is sent', () => {
    const decoder = new ProfileDecoder(compiled);
    const events = [
      message([...MSB, 1], 0),
      message([...LSB, 0], 0),
      message([...LSB, 1], 100),
      message([...LSB, 2], 200),
    ].map((each) => decoder.decode(each));
    expect(values(events)).toEqual([128 / 0x3fff, 130 / 0x3fff]);
  });

  it('gets back in step after a lost half once the fader pauses', () => {
    const decoder = new ProfileDecoder(compiled);
    const events = [
      message([...MSB, 1], 0),
      message([...LSB, 5], 0),
      message([...LSB, 6], 50), // its MSB was lost
      message([...MSB, 2], 100),
      message([...LSB, 7], 101),
    ].map((each) => decoder.decode(each));
    expect(values(events)).toEqual([133 / 0x3fff, 263 / 0x3fff]);
  });
});
