import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createClick } from './click';
import { estimateLoopbackDelay } from './loopback';

const sampleRate = 48000;
const template = createClick(sampleRate);

/** Repeatable noise between -1 and 1. */
const noiseFrom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
};

const record = ({ clicks = [] as { at: number; gain: number }[], noise = 0, seed = 1 }) => {
  const next = noiseFrom(seed);
  const recording = Float32Array.from({ length: 4800 }, () => next() * noise);
  for (const { at, gain } of clicks) {
    template.forEach((sample, index) => {
      recording[at + index] = (recording[at + index] ?? 0) + sample * gain;
    });
  }
  return recording;
};

describe('estimateLoopbackDelay', () => {
  it('recovers a click at any offset within one sample, despite noise, level and polarity', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 4800 - template.length }),
        fc.double({ min: 0.3, max: 1, noNaN: true }),
        fc.constantFrom(1, -1),
        fc.integer(),
        (at, gain, polarity, seed) => {
          const recording = record({
            clicks: [{ at, gain: gain * polarity }],
            noise: 0.05,
            seed,
          });
          const result = estimateLoopbackDelay({ recording, sampleRate, template });
          if (!result.ok) throw new Error(result.error.message);
          expect(Math.abs(result.value.delaySamples - at)).toBeLessThanOrEqual(1);
          expect(result.value.delayMs).toBeCloseTo((result.value.delaySamples / 48000) * 1000);
        },
      ),
    );
  });

  it('measures from the moment the click was sent', () => {
    const recording = record({ clicks: [{ at: 1480, gain: 1 }] });
    const result = estimateLoopbackDelay({
      recording,
      sampleRate,
      template,
      emittedAtSample: 1000,
    });
    expect(result).toMatchObject({ value: { delaySamples: 480, delayMs: 10 } });
    expect(result.ok && result.value.confidence).toBeCloseTo(1);
  });

  it('prefers the direct sound to a quieter echo', () => {
    const recording = record({
      clicks: [
        { at: 500, gain: 1 },
        { at: 2000, gain: 0.5 },
      ],
    });
    expect(estimateLoopbackDelay({ recording, sampleRate, template })).toMatchObject({
      value: { delaySamples: 500 },
    });
  });

  it.each([
    ['silence', record({})],
    ['noise alone', record({ noise: 0.5 })],
    [
      'two equal clicks',
      record({
        clicks: [
          { at: 500, gain: 1 },
          { at: 2000, gain: 1 },
        ],
      }),
    ],
    [
      'a steady hum',
      Float32Array.from({ length: 4800 }, (_, index) => Math.sin((index * 2 * Math.PI) / 16)),
    ],
  ])('finds no clear peak in %s', (_name, recording) => {
    expect(estimateLoopbackDelay({ recording, sampleRate, template })).toMatchObject({
      error: { kind: 'noClearPeak' },
    });
  });

  it('lets the caller demand more confidence', () => {
    const input = {
      recording: record({ clicks: [{ at: 500, gain: 0.5 }], noise: 0.1 }),
      sampleRate,
      template,
    };
    expect(estimateLoopbackDelay(input).ok).toBe(true);
    expect(estimateLoopbackDelay(input, { minConfidence: 0.99 }).ok).toBe(false);
  });

  it.each([
    ['a short recording', { recording: new Float32Array(10) }],
    ['a silent template', { template: new Float32Array(10) }],
    ['a bad sample rate', { sampleRate: 0 }],
    ['a negative send time', { emittedAtSample: -1 }],
    ['a fractional send time', { emittedAtSample: 0.5 }],
    ['a send time past the end', { emittedAtSample: 4800 }],
  ])('rejects %s', (_name, override) => {
    const input = { recording: record({}), sampleRate, template, ...override };
    expect(estimateLoopbackDelay(input)).toMatchObject({ error: { kind: 'invalidInput' } });
  });
});
