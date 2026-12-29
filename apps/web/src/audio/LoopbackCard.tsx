import { Button, Card, StatusBadge } from '../ui';
import { useAudioStore, type LoopbackRun } from './audioStore';
import { adviceFor } from './describeAudioError';
import { formatMs, formatPercent } from './format';
import { useLoopback } from './useLoopback';

function RunResult({ result }: Pick<LoopbackRun, 'result'>) {
  if (result.ok) {
    return (
      <>
        <td className="py-2 pr-6 font-medium tabular-nums">{formatMs(result.value.delayMs)}</td>
        <td className="py-2 tabular-nums">{formatPercent(result.value.confidence)}</td>
      </>
    );
  }
  const heading = result.error.kind === 'noClearPeak' ? 'No clear click was heard. ' : '';
  return (
    <td colSpan={2} className="py-2 text-muted">
      {heading}
      {result.error.message} {adviceFor(result.error)}
    </td>
  );
}

function RunsTable({ runs }: { readonly runs: readonly LoopbackRun[] }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">Every measurement so far</caption>
      <thead className="text-xs text-muted">
        <tr>
          <th scope="col" className="w-16 py-2 pr-6 font-medium">
            Run
          </th>
          <th scope="col" className="py-2 pr-6 font-medium">
            Output
          </th>
          <th scope="col" className="w-32 py-2 pr-6 font-medium">
            Round trip
          </th>
          <th scope="col" className="w-1/3 py-2 font-medium">
            Confidence
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line border-t border-line">
        {runs.map(({ number, output, result }) => (
          <tr key={number} className="align-top">
            <th scope="row" className="py-2 pr-6 font-normal">
              {number}
            </th>
            <td className="py-2 pr-6">{output.label}</td>
            <RunResult result={result} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Runs the loopback test as often as wanted and lists every result. */
export function LoopbackCard() {
  const runs = useAudioStore((state) => state.runs);
  const { output, running, run } = useLoopback();
  return (
    <Card
      title="Loopback test"
      description="Plays a short click and listens for it. Each run takes about two seconds."
    >
      <div className="space-y-4">
        <p className="max-w-prose text-sm">
          Hold a microphone, or the laptop itself, close to a speaker, or run a cable from an output
          to an input. Then run the measurement at least three times somewhere quiet.
        </p>
        <p className="max-w-prose text-sm text-muted">
          The result is the full round trip: out through the speaker and back in through the
          microphone. It includes input latency, so it overstates the output latency. The browser
          will ask to use the microphone, and nothing is saved.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={running} onClick={() => void run()}>
            Run measurement
          </Button>
          {running && <StatusBadge status="running" label="Listening" />}
          <p className="text-sm text-muted">Plays through: {output.label}</p>
        </div>
        <div aria-live="polite">{runs.length > 0 && <RunsTable runs={runs} />}</div>
      </div>
    </Card>
  );
}
