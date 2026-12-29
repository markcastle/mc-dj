import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileDecoder, compileProfile } from '../profile';
import { emptyProfile, testProfile } from '../profile/testProfile';
import { CoverageTracker } from './CoverageTracker';

const compiled = compileProfile(testProfile);

describe('CoverageTracker', () => {
  let tracker: CoverageTracker;
  let decoder: ProfileDecoder;

  beforeEach(() => {
    tracker = new CoverageTracker(compiled);
    decoder = new ProfileDecoder(compiled);
  });

  const send = (...bytes: number[]) => {
    const message = { bytes: Uint8Array.from(bytes), timeMs: 0 };
    const event = decoder.decode(message);
    if (event) tracker.recordEvent(event);
    else tracker.recordUnknown(message);
  };
  const coverage = (id: string) =>
    tracker.snapshot().controls.find(({ controlId }) => controlId === id);

  it('starts with everything untested', () => {
    const { controls, passed, total, progress, unknown } = tracker.snapshot();
    expect(controls.map(({ controlId }) => controlId)).toEqual(
      testProfile.controls.map(({ id }) => id),
    );
    expect(controls.every(({ status }) => status === 'untested')).toBe(true);
    expect({ passed, total, progress, unknown }).toEqual({
      passed: 0,
      total: 8,
      progress: 0,
      unknown: [],
    });
  });

  it.each([
    { id: 'play', first: [0x91, 7, 127], rest: [[0x91, 7, 0]] },
    { id: 'volume', first: [0xb1, 0, 6], rest: [[0xb1, 0, 121]] },
    { id: 'browse', first: [0xb0, 1, 1], rest: [[0xb0, 1, 127]] },
    { id: 'jogEdge', first: [0xb1, 9, 1], rest: [[0xb1, 9, 127]] },
    {
      id: 'jogTop',
      first: [0x91, 8, 127],
      rest: [
        [0x91, 8, 0],
        [0xb1, 10, 1],
        [0xb1, 10, 127],
      ],
    },
    {
      id: 'pad2',
      first: [0x96, 1, 127],
      rest: [
        [0x96, 1, 0],
        [0x96, 17, 127],
        [0x96, 17, 0],
      ],
    },
  ])('takes $id from untested through partial to passed', ({ id, first, rest }) => {
    send(...first);
    expect(coverage(id)?.status).toBe('partial');
    for (const bytes of rest) {
      expect(coverage(id)?.status).toBe('partial');
      send(...bytes);
    }
    expect(coverage(id)).toMatchObject({ status: 'passed', remaining: [] });
    expect(tracker.snapshot().progress).toBe(1 / 8);
  });

  it('does not count mid travel or zero ticks', () => {
    send(0xb1, 0, 64);
    send(0xb0, 1, 0);
    expect(coverage('volume')?.status).toBe('untested');
    expect(coverage('browse')?.status).toBe('untested');
  });

  it('says what is left to do', () => {
    send(0xb1, 0, 0);
    expect(coverage('volume')?.remaining).toEqual(['maximum']);
  });

  it('notes the Shift layer without requiring it', () => {
    expect(coverage('play')?.shiftSeen).toBe(false);
    send(0x91, 7, 127);
    send(0x94, 7, 127);
    expect(coverage('play')).toMatchObject({ shiftSeen: true, status: 'partial' });
  });

  it('does not list the first half of a 14-bit value as unknown', () => {
    send(0xb1, 8, 0);
    expect(tracker.snapshot().unknown).toEqual([]);
    send(0xb1, 40, 0);
    expect(coverage('tempo')?.remaining).toEqual(['maximum']);
  });

  it('groups unknown messages by address', () => {
    send(0x92, 50, 127);
    send(0x82, 50, 0);
    send(0xb2, 50, 3);
    send(0xe1, 3, 4);
    send(0xe1, 9, 4);
    send(0xf8);
    send();
    expect(tracker.snapshot().unknown).toEqual([
      { type: 'note', status: 0x92, channel: 2, number: 50, count: 2 },
      { type: 'controlChange', status: 0xb2, channel: 2, number: 50, count: 1 },
      { type: 'other', status: 0xe1, channel: 1, number: null, count: 2 },
      { type: 'other', status: 0xf8, channel: null, number: null, count: 1 },
    ]);
  });

  it('returns the same frozen snapshot until something changes', () => {
    const before = tracker.snapshot();
    expect(tracker.snapshot()).toBe(before);
    expect(Object.isFrozen(before)).toBe(true);

    send(0x91, 7, 127);
    const after = tracker.snapshot();
    expect(after).not.toBe(before);
    expect(before.controls[0]?.status).toBe('untested');

    send(0x91, 7, 127);
    expect(tracker.snapshot()).toBe(after);
  });

  it('ignores events from another profile', () => {
    tracker.recordEvent({
      controlId: 'ghost',
      shift: false,
      timeMs: 0,
      kind: 'button',
      pressed: true,
    });
    expect(tracker.snapshot().passed).toBe(0);
  });

  it('reports zero progress for a profile without controls', () => {
    const empty = compileProfile(emptyProfile);
    expect(new CoverageTracker(empty).snapshot().progress).toBe(0);
  });
});
