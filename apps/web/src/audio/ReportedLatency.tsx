import { hrefFor } from '../navigation/useHashRoute';
import { Card, DataList, DataRow } from '../ui';
import { AUDIO_ROUTING_ID } from './AudioRoutingScreen';
import type { RoutingResult } from './audioStore';
import { formatMs } from './format';

/** The browser's own latency figures, as found on the Audio routing screen. */
export function ReportedLatency({ routing }: { readonly routing: RoutingResult | null }) {
  return (
    <Card
      title="Reported by the browser"
      description={routing ? `For "${routing.device.label}".` : 'No output has been tested yet.'}
    >
      {routing && (
        <DataList>
          <DataRow
            label="Base latency"
            hint="Added by the browser's own buffering."
            value={formatMs(routing.info.baseLatencyMs)}
          />
          <DataRow
            label="Output latency"
            hint="The browser's estimate of the delay on the way to the speaker."
            value={
              routing.measuredOutputLatencyMs === null
                ? 'Not measured'
                : formatMs(routing.measuredOutputLatencyMs)
            }
          />
        </DataList>
      )}
      {routing?.measuredOutputLatencyMs == null && (
        <p className="mt-4 text-sm">
          <a href={hrefFor(AUDIO_ROUTING_ID)} className="underline underline-offset-4">
            {routing ? 'Play a tone' : 'Open an output'} on the Audio routing screen
          </a>{' '}
          to get these figures.
        </p>
      )}
    </Card>
  );
}
