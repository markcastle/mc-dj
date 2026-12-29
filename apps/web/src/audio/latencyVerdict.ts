import { summariseSamples, type SampleSummary } from '@mc-dj/audio';
import type { LoopbackRun } from './audioStore';
import { formatMs } from './format';

/** The longest delay we aim for. A target chosen by us, not a measured fact. */
export const GOOD_MS = 20;
/** Beyond this we would not promise that scratching feels right. Also a target. */
export const USABLE_MS = 35;

/** A cautious reading of the loopback measurements. */
export interface LatencyVerdict {
  readonly status: 'pass' | 'warn' | 'unknown';
  readonly rating: 'good' | 'usable' | 'tooSlow' | 'unknown';
  readonly title: string;
  readonly reason: string;
}

/** Summarises the successful runs through one output. `null` when there are none. */
export const summariseRuns = (
  runs: readonly LoopbackRun[],
  outputId: string,
): SampleSummary | null => {
  const delays = runs
    .filter(({ output }) => output.id === outputId)
    .flatMap(({ result }) => (result.ok ? [result.value.delayMs] : []));
  const summary = summariseSamples(delays);
  return summary.ok ? summary.value : null;
};

/**
 * Rates the median round trip against our targets.
 *
 * The round trip includes input latency, so it is an upper limit on the output latency. A
 * short one is therefore good evidence, but a long one never proves the output itself is
 * too slow. That is why the worst rating is a warning and not a failure.
 */
export const assessLatency = (summary: SampleSummary | null): LatencyVerdict => {
  if (!summary) {
    return {
      status: 'unknown',
      rating: 'unknown',
      title: 'Not measured yet',
      reason: 'Run the loopback test until at least one measurement succeeds.',
    };
  }
  const measured = `The typical round trip was ${formatMs(summary.median)}.`;
  if (summary.median <= GOOD_MS) {
    return {
      status: 'pass',
      rating: 'good',
      title: 'Looks good',
      reason: `${measured} The output delay on its own is shorter still, so jog wheels should feel immediate.`,
    };
  }
  if (summary.median <= USABLE_MS) {
    return {
      status: 'warn',
      rating: 'usable',
      title: 'Probably usable',
      reason: `${measured} The output delay on its own is shorter, so mixing should feel fine. Try scratching before relying on it.`,
    };
  }
  return {
    status: 'warn',
    rating: 'tooSlow',
    title: 'Too slow to promise scratching',
    reason: `${measured} Part of that is input delay, so the output may be better than this suggests, but this test cannot show it.`,
  };
};
