import { useMemo } from 'react';
import { useReportSection } from '../report';
import { PageHeader } from '../ui';
import { measurementOutput, useAudioStore } from './audioStore';
import { toLatencyReport } from './latencyReport';
import { LatencyVerdictCard } from './LatencyVerdictCard';
import { summariseRuns } from './latencyVerdict';
import { LoopbackCard } from './LoopbackCard';
import { ReportedLatency } from './ReportedLatency';

/** The registry id of this screen, and the key of its section in the report. */
export const LATENCY_ID = 'latency';

/** Shows the latency the browser reports, and measures the real round trip. */
export function LatencyScreen() {
  const routing = useAudioStore((state) => state.routing);
  const runs = useAudioStore((state) => state.runs);
  const output = useAudioStore(measurementOutput);
  const section = useMemo(() => toLatencyReport({ routing, runs }), [routing, runs]);
  useReportSection(LATENCY_ID, section);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Latency"
        summary="Measures how long sound takes to come out after it is asked for. Too long, and a jog wheel feels disconnected from the music."
      />
      <LoopbackCard />
      <LatencyVerdictCard summary={summariseRuns(runs, output.id)} />
      <ReportedLatency routing={routing} />
    </div>
  );
}
