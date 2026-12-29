import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseMidiMessage } from './parseMidiMessage';

const parse = (...bytes: number[]) => parseMidiMessage(Uint8Array.from(bytes));

describe('parseMidiMessage', () => {
  it.each([
    [[0x91, 7, 127], { kind: 'noteOn', channel: 1, note: 7, velocity: 127, data: [7, 127] }],
    [[0x91, 7, 0], { kind: 'noteOff', channel: 1, note: 7, velocity: 0, data: [7, 0] }],
    [[0x8f, 7, 64], { kind: 'noteOff', channel: 15, note: 7, velocity: 64, data: [7, 64] }],
    [[0xb0, 8, 65], { kind: 'controlChange', channel: 0, controller: 8, value: 65, data: [8, 65] }],
    [[0xe2, 0, 64], { kind: 'pitchBend', channel: 2, value: 8192, data: [0, 64] }],
    [[0xe2, 127, 127], { kind: 'pitchBend', channel: 2, value: 16383, data: [127, 127] }],
  ])('understands %j', (bytes, expected) => {
    expect(parse(...bytes)).toEqual(expected);
  });

  it.each([
    ['an empty message', [], null, []],
    ['a system message', [0xf8], null, []],
    ['data with no status byte', [1, 2, 3], null, [2, 3]],
    ['a program change', [0xc3, 5], 3, [5]],
    ['key pressure', [0xa3, 5, 6], 3, [5, 6]],
    ['a truncated note', [0x90, 5], 0, [5]],
    ['an over-long note', [0x90, 5, 6, 7], 0, [5, 6, 7]],
    ['an invalid data byte', [0x90, 5, 0x80], 0, [5, 0x80]],
    ['an invalid first data byte', [0x90, 0x80, 5], 0, [0x80, 5]],
  ])('reports %s as other', (_label, bytes, channel, data) => {
    expect(parse(...bytes)).toEqual({ kind: 'other', channel, data });
  });

  it('accepts any bytes and always keeps the data', async () => {
    await fc.assert(
      fc.property(fc.uint8Array(), (bytes) => {
        expect(parseMidiMessage(bytes).data).toEqual(Array.from(bytes.slice(1)));
      }),
    );
  });
});
