import { useId, useMemo } from 'react';
import { Button, Card } from '../../ui';
import { useMidiSession, useMidiState } from '../session/useMidiSession';
import { MidiScreen } from '../shared/MidiScreen';
import { fieldClass } from '../shared/TextField';
import type { LastTouched } from './ControlChecklist';
import { ControlGroupCard } from './ControlGroupCard';
import { describeEvent, fullName, groupControls } from './controlNames';
import { UnknownTable } from './UnknownTable';

function LastTouchedText({ last }: { readonly last: LastTouched | null }) {
  if (!last) return <>Nothing yet. Press a button or move a fader.</>;
  if (last.kind === 'unknown') {
    return (
      <>
        Unknown message <span className="font-mono">{last.hex}</span>
      </>
    );
  }
  return (
    <>
      <strong className="font-semibold">{fullName(last.event.controlId)}</strong>{' '}
      {describeEvent(last.event)}
    </>
  );
}

/** A checklist of every control on the controller, ticked off as each one is moved. */
export function ControlsScreen() {
  const { checklist, compiled } = useMidiSession();
  const { coverage, unknown, last, remarks } = useMidiState((state) => state.checklist);
  const progressId = useId();
  const remarksId = useId();
  const groups = useMemo(() => groupControls(compiled.profile.controls), [compiled]);
  const byId = useMemo(
    () => new Map(coverage.controls.map((control) => [control.controlId, control])),
    [coverage],
  );
  const lastId = last?.kind === 'control' ? last.event.controlId : null;

  return (
    <MidiScreen
      title="Controls"
      summary="Move every control once. Turn knobs and faders to both ends, and turn wheels both ways."
    >
      <Card title="Progress">
        <div className="flex flex-wrap items-center gap-4">
          <p id={progressId} className="text-lg font-semibold tabular-nums">
            {coverage.passed} of {coverage.total} controls passed
          </p>
          <progress
            aria-labelledby={progressId}
            value={coverage.passed}
            max={coverage.total}
            className="h-2 min-w-40 flex-1 appearance-none overflow-hidden rounded-full bg-line [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-accent"
          />
          <Button onClick={() => checklist.restart()}>Start again</Button>
        </div>
        <p className="mt-4 text-sm">
          <span className="text-muted">Last touched: </span>
          <LastTouchedText last={last} />
        </p>
        <p className="mt-1 text-sm text-muted">
          Check that this names the control you really moved. If it does not, write it down below.
        </p>
      </Card>
      <Card
        title="Unknown messages"
        description="Your controller sent these, but the profile does not know them. They are the most useful part of the report, so please say what you touched."
      >
        <UnknownTable rows={unknown} onNote={(key, note) => checklist.setNote(key, note)} />
      </Card>
      <Card title="Anything wrong or missing?">
        <label htmlFor={remarksId} className="text-sm text-muted">
          Controls with the wrong name, or that sent nothing at all. This goes into the report.
        </label>
        <textarea
          id={remarksId}
          rows={3}
          value={remarks}
          onChange={(event) => checklist.setRemarks(event.target.value)}
          placeholder="For example: pressing Sync on deck A showed Deck A: Cue"
          className={`${fieldClass} mt-2`}
        />
      </Card>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {groups.map((group) => (
          <ControlGroupCard key={group.title} group={group} coverage={byId} lastId={lastId} />
        ))}
      </div>
    </MidiScreen>
  );
}
