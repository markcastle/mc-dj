import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { summariseSamples } from './stats';

describe('summariseSamples', () => {
  it('summarises an odd and an even count', () => {
    expect(summariseSamples([3, 1, 2])).toEqual({
      ok: true,
      value: { count: 3, min: 1, median: 2, p95: 3, max: 3 },
    });
    expect(summariseSamples([10, 1, 3, 2])).toMatchObject({ value: { median: 2.5 } });
  });

  it('uses nearest-rank for p95 and leaves the input alone', () => {
    const samples = Array.from({ length: 100 }, (_, index) => 100 - index);
    expect(summariseSamples(samples)).toMatchObject({ value: { p95: 95 } });
    expect(samples[0]).toBe(100);
  });

  it('rejects an empty list and unusable numbers', () => {
    expect(summariseSamples([])).toMatchObject({ error: { kind: 'emptySamples' } });
    expect(summariseSamples([1, NaN])).toMatchObject({ error: { kind: 'invalidInput' } });
  });

  it('always keeps its figures in order', async () => {
    await fc.assert(
      fc.property(fc.array(fc.integer(), { minLength: 1 }), (samples) => {
        const result = summariseSamples(samples);
        if (!result.ok) throw new Error('expected a summary');
        const { min, median, p95, max } = result.value;
        expect(min).toBeLessThanOrEqual(median);
        expect(median).toBeLessThanOrEqual(p95);
        expect(p95).toBeLessThanOrEqual(max);
      }),
    );
  });
});
