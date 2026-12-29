import type { SampleSummary } from '@mc-dj/audio';
import { Card, DataList, DataRow } from '../ui';
import { formatMs } from './format';
import { assessLatency, GOOD_MS, USABLE_MS } from './latencyVerdict';
import { VerdictSummary } from './VerdictSummary';

export interface LatencyVerdictCardProps {
  readonly summary: SampleSummary | null;
}

/** Rates the measured round trip against our targets, and shows what those targets are. */
export function LatencyVerdictCard({ summary }: LatencyVerdictCardProps) {
  const verdict = assessLatency(summary);
  return (
    <Card title="Verdict" description="Is this output quick enough to scratch with?">
      <VerdictSummary status={verdict.status} title={verdict.title} reason={verdict.reason} />
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <h4 className="mb-3 text-sm font-semibold">Our targets</h4>
          <DataList>
            <DataRow label={`Up to ${GOOD_MS} ms`} value="Good" />
            <DataRow label={`${GOOD_MS} to ${USABLE_MS} ms`} value="Usable" />
            <DataRow label={`Above ${USABLE_MS} ms`} value="Too slow to promise scratching" />
          </DataList>
          <p className="mt-3 text-sm text-muted">
            These are goals we chose, not measured facts about what a DJ can feel.
          </p>
        </div>
        {summary && (
          <div>
            <h4 className="mb-3 text-sm font-semibold">Successful runs on this output</h4>
            <DataList>
              <DataRow label="Runs" value={summary.count} />
              <DataRow label="Median" value={formatMs(summary.median)} />
              <DataRow label="Fastest" value={formatMs(summary.min)} />
              <DataRow label="95th percentile" value={formatMs(summary.p95)} />
              <DataRow label="Slowest" value={formatMs(summary.max)} />
            </DataList>
          </div>
        )}
      </div>
    </Card>
  );
}
