import { serialiseRecording } from '@mc-dj/midi';
import { useState } from 'react';
import { Button, Card } from '../../ui';
import { useMidiSession, useMidiState } from '../session/useMidiSession';
import { MidiScreen } from '../shared/MidiScreen';
import { Stats } from '../shared/Stats';
import { DELAY_SAMPLE_LIMIT, RECORDING_LIMIT, TABLE_LIMIT } from './MessageMonitor';
import { MessageTable } from './MessageTable';
import { recordingFileName, type SaveText } from './saveText';
import { saveTextToDisk } from './saveText.browser';

const count = (value: number): string => value.toLocaleString('en-GB');
const milliseconds = (value: number | undefined): string =>
  value === undefined ? '-' : `${value.toFixed(1)} ms`;

export interface MidiMonitorScreenProps {
  /** How the recording is saved. Tests pass a fake one. */
  readonly saveText?: SaveText;
}

/** Connects to a controller and shows every message it sends, as it arrives. */
export function MidiMonitorScreen({ saveText = saveTextToDisk }: MidiMonitorScreenProps) {
  const { monitor, compiled } = useMidiSession();
  const traffic = useMidiState((state) => state.traffic);
  const [saved, setSaved] = useState('');
  const { entries, paused, messageCount, recordedCount, perSecond, peakPerSecond, delay } = traffic;
  const isEmpty = messageCount === 0;

  const download = () => {
    const text = serialiseRecording(monitor.recording());
    const result = saveText(recordingFileName(new Date()), text);
    setSaved(result.ok ? `Saved ${result.value}` : result.error.message);
  };

  return (
    <MidiScreen
      title="MIDI monitor"
      summary="Shows everything your controller sends. Move a control and check that a message appears."
    >
      <Stats
        stats={[
          { label: 'Messages received', value: count(messageCount) },
          { label: 'Per second', value: count(perSecond) },
          { label: 'Peak per second', value: count(peakPerSecond) },
          {
            label: 'Typical delay',
            value: milliseconds(delay?.median),
            hint: delay
              ? `Fastest ${milliseconds(delay.min)}, 95% within ${milliseconds(delay.p95)}, slowest ${milliseconds(delay.max)}`
              : `From the browser to the app, over the last ${count(DELAY_SAMPLE_LIMIT)} messages`,
          },
        ]}
      />
      <Card
        title="Messages"
        description={`Newest first, up to ${count(TABLE_LIMIT)}. Channels count from 1, with the number used in profiles in brackets.`}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Button onClick={() => monitor.setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</Button>
          <Button onClick={() => monitor.clear()} disabled={isEmpty}>
            Clear
          </Button>
          <Button onClick={download} disabled={isEmpty}>
            Download recording
          </Button>
          <p role="status" aria-label="Recording result" className="text-sm text-muted">
            {saved}
          </p>
        </div>
        <p className="mb-4 text-sm text-muted">
          {paused && <strong className="text-ink">The table is paused. </strong>}
          Pause only holds the table still: counting and recording carry on. The recording has{' '}
          {count(recordedCount)} messages and keeps the latest {count(RECORDING_LIMIT)}. Clear
          empties the table, the counters and the recording.
        </p>
        <MessageTable entries={entries} compiled={compiled} />
      </Card>
    </MidiScreen>
  );
}
