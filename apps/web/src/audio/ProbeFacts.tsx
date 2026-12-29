import { describeOutputStrategy } from '@mc-dj/audio';
import { Card, DataList, DataRow } from '../ui';
import type { RoutingResult } from './audioStore';
import { formatMs } from './format';
import { looksLikeController } from './outputs';
import { CHANNELS_NEEDED, describeChannelCount } from './routingVerdict';

/** Step 2: what the browser claims about the output, led by the number that matters most. */
export function ProbeFacts({ routing }: { readonly routing: RoutingResult }) {
  const { device, info, measuredOutputLatencyMs } = routing;
  const strategy = describeOutputStrategy(info.strategy);
  const enough = info.maxChannelCount >= CHANNELS_NEEDED;
  return (
    <Card title="2. What the browser reports" description={`For "${device.label}".`}>
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <p className="flex items-baseline gap-3">
            <span
              className={`text-7xl font-semibold tabular-nums ${enough ? 'text-good' : 'text-warn'}`}
            >
              {info.maxChannelCount}
            </span>
            <span className="text-lg">
              {info.maxChannelCount === 1 ? 'output channel' : 'output channels'}
            </span>
          </p>
          <p className="mt-3 max-w-prose text-sm">{describeChannelCount(info.maxChannelCount)}</p>
          {!enough && (
            <p className="mt-3 max-w-prose text-sm text-muted">
              Worth trying: look for a speaker setup option for this device in the operating system
              (Quadraphonic in the Windows Sound settings, Configure Speakers in Audio MIDI Setup on
              a Mac), then open the output again.
            </p>
          )}
          {!looksLikeController(device.label) && (
            <p className="mt-3 max-w-prose text-sm text-warn">
              The name does not mention the controller. If this is another device, such as the
              computer&apos;s own speakers, the result says nothing about the controller.
            </p>
          )}
        </div>
        <DataList>
          <DataRow label="Channels opened" value={info.activeChannelCount} />
          <DataRow label="Sample rate" value={`${info.sampleRate} Hz`} />
          <DataRow label="Base latency" value={formatMs(info.baseLatencyMs)} />
          <DataRow
            label="Output latency"
            hint="Measured by the browser while a tone plays."
            value={
              measuredOutputLatencyMs === null
                ? 'Play a tone to measure'
                : formatMs(measuredOutputLatencyMs)
            }
          />
          <DataRow label="Best plan" hint={strategy.detail} value={strategy.title} />
        </DataList>
      </div>
    </Card>
  );
}
