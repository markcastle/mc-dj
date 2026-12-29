import { ok } from '@mc-dj/core';
import { expect, it } from 'vitest';
import type { LoopbackRun } from './audioStore';
import { toLatencyReport } from './latencyReport';
import { assessLatency, summariseRuns } from './latencyVerdict';
import { failure, probeInfo } from './testRoutingProbe';

const output = { id: '', label: 'System default output' };
const run = (number: number, delayMs: number, device = output): LoopbackRun => ({
  number,
  output: device,
  result: ok({ delayMs, delaySamples: delayMs * 48, confidence: 0.9 }),
});
const failed: LoopbackRun = { number: 9, output, result: failure('noClearPeak', 'No click.') };

it.each([
  [20, 'pass', 'good'],
  [20.1, 'warn', 'usable'],
  [35, 'warn', 'usable'],
  [35.1, 'warn', 'tooSlow'],
])('rates a round trip of %f ms as %s (%s)', (delay, status, rating) => {
  expect(assessLatency(summariseRuns([run(1, delay)], ''))).toMatchObject({ status, rating });
});

it('summarises only the successful runs on the output in question', () => {
  const other = run(3, 90, { id: 'other', label: 'Other' });
  expect(summariseRuns([run(1, 10), run(2, 20), other, failed], '')).toMatchObject({
    count: 2,
    median: 15,
  });
  expect(summariseRuns([failed], '')).toBeNull();
  expect(assessLatency(null).status).toBe('unknown');
});

it('reports the browser figures, every run and the verdict', () => {
  expect(toLatencyReport({ routing: null, runs: [] })).toBeUndefined();
  expect(toLatencyReport({ routing: null, runs: [failed] })).toMatchObject({
    status: 'unknown',
    data: { reported: null, summary: null },
  });
  const report = toLatencyReport({
    routing: {
      device: output,
      info: probeInfo(4),
      measuredOutputLatencyMs: 11,
      played: [],
      answers: {},
    },
    runs: [run(1, 10), failed],
  });
  expect(report).toMatchObject({
    status: 'pass',
    data: {
      output: 'System default output',
      reported: { baseLatencyMs: 5, outputLatencyMs: 11 },
      runs: [
        { number: 1, ok: true, delayMs: 10, confidence: 0.9 },
        { number: 9, ok: false, error: { kind: 'noClearPeak', message: 'No click.' } },
      ],
      summary: { count: 1, median: 10 },
      targetsMs: { good: 20, usable: 35 },
    },
  });
  expect(JSON.parse(JSON.stringify(report))).toEqual(report);
});
