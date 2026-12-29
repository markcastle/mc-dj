import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calibrateJog } from './jogCalibration';

const steady = (count: number, ticks: number, everyMs: number) =>
  Array.from({ length: count }, (_, index) => ({ ticks, timeMs: index * everyMs }));

describe('calibrateJog', () => {
  it('measures resolution, speed and batch size', () => {
    expect(calibrateJog(steady(744, 1, 1), 3)).toEqual({
      ok: true,
      value: { ticksPerRev: 248, peakTicksPerSecond: 1000, maxTicksPerMessage: 1 },
    });
  });

  it('works in either direction and allows for a small correction', () => {
    const samples = [...steady(250, -1, 1), { ticks: 2, timeMs: 300 }];
    expect(calibrateJog(samples, 1)).toMatchObject({
      ok: true,
      value: { ticksPerRev: 248, maxTicksPerMessage: 2 },
    });
  });

  it('finds the fastest part of an uneven turn', () => {
    const slow = steady(100, 1, 10);
    const fast = steady(20, 5, 5).map(({ ticks, timeMs }) => ({ ticks, timeMs: timeMs + 2000 }));
    expect(calibrateJog([...slow, ...fast], 1)).toMatchObject({
      ok: true,
      value: { ticksPerRev: 200, peakTicksPerSecond: 1000, maxTicksPerMessage: 5 },
    });
  });

  it('gives a finite speed when messages share a timestamp', () => {
    expect(calibrateJog(steady(10, 10, 0), 1)).toMatchObject({
      ok: true,
      value: { peakTicksPerSecond: 2000 },
    });
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects %d revolutions', (revolutions) => {
    expect(calibrateJog(steady(300, 1, 1), revolutions)).toMatchObject({
      ok: false,
      error: { kind: 'invalidRevolutions' },
    });
  });

  it.each([
    ['nothing', []],
    ['one message', [{ ticks: 60, timeMs: 0 }]],
    ['a nudge', steady(5, 1, 1)],
    ['there and back', [...steady(100, 1, 1), ...steady(100, -1, 1)]],
  ])('rejects %s as too little data', (_name, samples) => {
    expect(calibrateJog(samples, 1)).toMatchObject({
      ok: false,
      error: { kind: 'tooLittleData' },
    });
  });

  it('recovers the resolution of any wheel', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 16, max: 2000 }),
        fc.integer({ min: 1, max: 5 }),
        (tpr, revs) => {
          expect(calibrateJog(steady(tpr * revs, 1, 2), revs)).toMatchObject({
            ok: true,
            value: { ticksPerRev: tpr },
          });
        },
      ),
      { numRuns: 25 },
    );
  });
});
