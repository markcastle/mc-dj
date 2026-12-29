import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseRecording, serialiseRecording } from './recording';

describe('recordings', () => {
  it('writes one compact JSON object per line', () => {
    const text = serialiseRecording([
      { timeMs: 1200.5, bytes: Uint8Array.of(0x91, 7, 127) },
      { timeMs: 1300, bytes: Uint8Array.of(0x91, 7, 0) },
    ]);
    expect(text).toBe('{"t":1200.5,"b":[145,7,127]}\n{"t":1300,"b":[145,7,0]}\n');
  });

  it('reads back exactly what was written', async () => {
    const rawMidi = fc.record({
      timeMs: fc.double({ min: 0, noNaN: true, noDefaultInfinity: true }).map((time) => time + 0),
      bytes: fc.uint8Array(),
    });
    await fc.assert(
      fc.property(fc.array(rawMidi), (messages) => {
        expect(parseRecording(serialiseRecording(messages))).toEqual({ ok: true, value: messages });
      }),
    );
  });

  it('tolerates blank lines and Windows line endings', () => {
    const result = parseRecording('\r\n{"t":1,"b":[248]}\r\n\r\n');
    expect(result).toEqual({ ok: true, value: [{ timeMs: 1, bytes: Uint8Array.of(248) }] });
  });

  it.each([
    'not json',
    '{"t":1}',
    '{"t":"1","b":[1]}',
    '{"t":1,"b":[256]}',
    '{"t":1,"b":[1.5]}',
    'null',
  ])('names the line that is wrong: %s', (bad) => {
    expect(parseRecording(`{"t":1,"b":[248]}\n\n${bad}\n`)).toMatchObject({
      ok: false,
      error: {
        kind: 'invalidRecording',
        line: 3,
        message: 'Line 3 of the recording is not a valid MIDI message.',
      },
    });
  });
});
