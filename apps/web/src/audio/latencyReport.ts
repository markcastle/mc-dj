import type { ReportSection } from '../report';
import { measurementOutput, type AudioState } from './audioStore';
import { assessLatency, GOOD_MS, summariseRuns, USABLE_MS } from './latencyVerdict';

/** Builds the latency section of the report, or `undefined` while there is nothing to say. */
export const toLatencyReport = ({
  routing,
  runs,
}: Pick<AudioState, 'routing' | 'runs'>): ReportSection | undefined => {
  if (!routing && runs.length === 0) return undefined;
  const output = measurementOutput({ routing });
  const summary = summariseRuns(runs, output.id);
  const verdict = assessLatency(summary);
  return {
    status: verdict.status,
    summary: `${verdict.title}. ${verdict.reason}`,
    data: {
      output: output.label,
      reported: routing && {
        baseLatencyMs: routing.info.baseLatencyMs,
        outputLatencyMs: routing.measuredOutputLatencyMs,
      },
      runs: runs.map(({ number, output: { label }, result }) =>
        result.ok
          ? { number, output: label, ok: true, ...result.value }
          : {
              number,
              output: label,
              ok: false,
              error: { kind: result.error.kind, message: result.error.message },
            },
      ),
      summary: summary && { ...summary },
      targetsMs: { good: GOOD_MS, usable: USABLE_MS },
      verdict: { ...verdict },
    },
  };
};
