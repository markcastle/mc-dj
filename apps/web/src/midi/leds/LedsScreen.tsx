import { useEffect, useMemo } from 'react';
import { Button, Card } from '../../ui';
import { groupControls } from '../controls/controlNames';
import { useMidiSession, useMidiState } from '../session/useMidiSession';
import { MidiScreen } from '../shared/MidiScreen';
import { Cell, ScrollTable } from '../shared/ScrollTable';
import { ledControlIds, SENT_LOG_LIMIT, type SentMessage } from './LedBench';
import { LedRow } from './LedRow';
import { RawSender } from './RawSender';

function SentLog({ log }: { readonly log: readonly SentMessage[] }) {
  if (log.length === 0) return <p className="text-sm text-muted">Nothing sent yet.</p>;
  return (
    <ScrollTable
      caption="Sent messages, newest first"
      columns={['Time', 'Bytes', 'Purpose', 'Result']}
    >
      {log.toReversed().map(({ sequence, timeMs, hex, purpose, problem }) => (
        <tr key={sequence}>
          <Cell mono>{(timeMs / 1000).toFixed(3)} s</Cell>
          <Cell mono>{hex}</Cell>
          <Cell>{purpose}</Cell>
          <Cell>{problem ?? 'Sent'}</Cell>
        </tr>
      ))}
    </ScrollTable>
  );
}

/** Lights each LED so that a person can check it, and explores lights the profile lacks. */
export function LedsScreen() {
  const { leds: bench, compiled } = useMidiSession();
  const { lit, verdicts, sweeping, log, rawSends } = useMidiState((state) => state.leds);
  const selected = useMidiState((state) => state.selected);
  const present = useMidiState((state) => state.present);
  const canSend = present && selected?.hasOutput === true;
  const groups = useMemo(() => {
    const ids = new Set(ledControlIds(compiled));
    return groupControls(compiled.profile.controls.filter(({ id }) => ids.has(id)));
  }, [compiled]);

  // A sweep nobody is watching would only leave the controller flashing.
  useEffect(() => () => bench.stopSweep(), [bench]);

  return (
    <MidiScreen
      title="LEDs"
      summary="Switches each light on and off. Only you can see whether it worked, so say what happened."
    >
      {!canSend && (
        <p className="rounded-xl border border-line bg-panel p-4 text-sm">
          {present
            ? 'This device has no MIDI output, so nothing can be sent to it and its lights cannot be tested. Choose another device if you have one.'
            : 'The lights can be tested once a controller is connected.'}
        </p>
      )}
      <Card
        title="All lights"
        description="Lights every LED in turn. Watch the controller, then record what you saw below."
      >
        <div className="flex flex-wrap gap-3">
          {sweeping ? (
            <Button variant="primary" onClick={() => bench.stopSweep()}>
              Stop sweep
            </Button>
          ) : (
            <Button variant="primary" disabled={!canSend} onClick={() => bench.startSweep()}>
              Sweep all
            </Button>
          )}
          <Button disabled={!canSend || sweeping || lit.size === 0} onClick={() => bench.allOff()}>
            All off
          </Button>
        </div>
      </Card>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {groups.map(({ title, controls }) => (
          <Card key={title} title={title}>
            <ul className="-mx-3 space-y-1">
              {controls.map(({ id }) => (
                <LedRow
                  key={id}
                  controlId={id}
                  on={lit.has(id)}
                  verdict={verdicts.get(id)}
                  canSend={canSend && !sweeping}
                  canJudge={selected !== null}
                  onSwitch={(on) => bench.setLight(id, on)}
                  onVerdict={(verdict) => bench.setVerdict(id, verdict)}
                />
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <RawSender
        sends={rawSends}
        canSend={canSend}
        onSend={(bytes) => bench.sendRaw(bytes)}
        onNote={(sequence, note) => bench.setNote(sequence, note)}
      />
      <Card
        title="Sent messages"
        description={`Everything sent to the controller, newest first, up to ${SENT_LOG_LIMIT}.`}
      >
        <SentLog log={log} />
      </Card>
    </MidiScreen>
  );
}
