import { Card } from '../ui';
import type { RoutingResult } from './audioStore';
import { assessRouting, fallbacksFor } from './routingVerdict';
import { VerdictSummary } from './VerdictSummary';

/** Step 4: the answer, and what could be done instead when it is no. */
export function RoutingVerdictCard({ routing }: { readonly routing: RoutingResult }) {
  const channelCount = routing.info.activeChannelCount;
  const verdict = assessRouting({ channelCount, answers: routing.answers });
  const fallbacks = fallbacksFor(verdict, channelCount);
  return (
    <Card title="4. Verdict" description="Can master and cue play independently on this output?">
      <VerdictSummary status={verdict.status} title={verdict.title} reason={verdict.reason} />
      {fallbacks.length > 0 && (
        <div className="mt-5">
          <h4 className="text-sm font-semibold">What would work instead</h4>
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm">
            {fallbacks.map(({ title, detail }) => (
              <li key={title}>
                <span className="font-medium">{title}</span>
                <p className="max-w-prose text-muted">{detail}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}
