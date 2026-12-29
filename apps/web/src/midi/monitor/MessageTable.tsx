import { formatHex, type CompiledProfile, type LogEntry } from '@mc-dj/midi';
import { memo } from 'react';
import { fullName } from '../controls/controlNames';
import { identify } from '../identify';
import { Cell, ScrollTable } from '../shared/ScrollTable';
import { describeMessage } from './describeMessage';

interface RowProps {
  readonly entry: LogEntry;
  readonly compiled: CompiledProfile;
}

function Recognised({ entry, compiled }: RowProps) {
  const identity = identify(compiled, entry.message.bytes);
  if (identity.kind === 'unknown') return <span className="text-warn">Unknown</span>;
  const details = [identity.shift ? 'with Shift' : '', identity.half ? 'half of a value' : '']
    .filter(Boolean)
    .join(', ');
  return (
    <>
      {fullName(identity.controlId)}{' '}
      <span className="font-mono text-xs text-muted">{identity.controlId}</span>
      {details && <span className="text-xs text-muted"> ({details})</span>}
    </>
  );
}

/** An entry never changes, so its row is drawn once however many others arrive. */
const MessageRow = memo(function MessageRow({ entry, compiled }: RowProps) {
  const { bytes, timeMs } = entry.message;
  const { type, channel, channelHint, number, value } = describeMessage(bytes);
  return (
    <tr>
      <Cell mono>{(timeMs / 1000).toFixed(3)} s</Cell>
      <Cell mono>{formatHex(bytes)}</Cell>
      <Cell>{type}</Cell>
      <Cell mono>
        {channel} {channelHint && <span className="text-muted">({channelHint})</span>}
      </Cell>
      <Cell mono>{number}</Cell>
      <Cell mono>{value}</Cell>
      <Cell>
        <Recognised entry={entry} compiled={compiled} />
      </Cell>
    </tr>
  );
});

export interface MessageTableProps {
  /** Oldest first, as the log keeps them. */
  readonly entries: readonly LogEntry[];
  readonly compiled: CompiledProfile;
}

/** Recent messages, newest first. Not a live region: it would talk without end. */
export function MessageTable({ entries, compiled }: MessageTableProps) {
  if (entries.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-muted">
        No messages yet. Once a controller is connected, press a button or move a fader and it will
        show here.
      </p>
    );
  }
  return (
    <ScrollTable
      caption="MIDI messages, newest first"
      columns={['Time', 'Bytes', 'Type', 'Channel', 'Number', 'Value', 'Control']}
    >
      {entries.toReversed().map((entry) => (
        <MessageRow key={entry.sequence} entry={entry} compiled={compiled} />
      ))}
    </ScrollTable>
  );
}
