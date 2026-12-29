import type { DeckId } from '@mc-dj/core';
import { Button, Card, DataList, DataRow, StatusBadge } from '../../ui';
import { CALIBRATION_TURNS, type JogDeckState } from './JogBench';

function SeenBadge({ seen }: { readonly seen: boolean }) {
  return <StatusBadge status={seen ? 'pass' : 'unknown'} label={seen ? 'Seen' : 'Not seen yet'} />;
}

const figure = (value: number | undefined): string =>
  value === undefined ? '-' : value.toLocaleString('en-GB', { maximumFractionDigits: 1 });

function RunMessage({ jog }: { readonly jog: JogDeckState }) {
  if (jog.phase === 'measuring') {
    return <>Measuring. Turn the wheel {CALIBRATION_TURNS} full turns, then press Stop.</>;
  }
  if (jog.phase === 'failed') return <span className="text-warn">{jog.problem}</span>;
  if (jog.phase !== 'done') return null;
  return jog.topTicks > 0 ? (
    <>Measured. Run it again if you did not stop exactly on the mark.</>
  ) : (
    <span className="text-warn">
      Measured, but the wheel counted backwards. If you did turn clockwise, the profile has the
      direction wrong.
    </span>
  );
}

export interface JogDeckCardProps {
  readonly deck: DeckId;
  readonly jog: JogDeckState;
  /** The value in the profile now, shown for comparison. */
  readonly expectedTicksPerRev: number | null;
  /** False when there is no controller to listen to. */
  readonly canStart: boolean;
  readonly onStart: () => void;
  readonly onStop: () => void;
}

/** One deck's guided measurement and its results. */
export function JogDeckCard({
  deck,
  jog,
  expectedTicksPerRev,
  canStart,
  onStart,
  onStop,
}: JogDeckCardProps) {
  const measuring = jog.phase === 'measuring';
  const { calibration } = jog;
  return (
    <Card title={`Deck ${deck}`}>
      <div className="flex flex-wrap items-center gap-3">
        {measuring ? (
          <Button variant="primary" onClick={onStop}>
            Stop deck {deck}
          </Button>
        ) : (
          <Button variant="primary" disabled={!canStart} onClick={onStart}>
            {jog.phase === 'idle' ? 'Start' : 'Measure again:'} deck {deck}
          </Button>
        )}
        <p className="text-sm tabular-nums">
          <span className="text-muted">Ticks this run: </span>
          {figure(jog.topTicks)}
          {jog.edgeTicks !== 0 && ` (and ${figure(jog.edgeTicks)} from the edge)`}
        </p>
      </div>
      <p role="status" className="mt-3 min-h-10 text-sm">
        <RunMessage jog={jog} />
      </p>
      <div className="mt-3">
        <DataList>
          <DataRow
            label="Ticks per turn"
            value={figure(calibration?.ticksPerRev)}
            hint={
              expectedTicksPerRev === null
                ? 'How finely the wheel is measured.'
                : `The profile expects about ${expectedTicksPerRev}.`
            }
          />
          <DataRow
            label="Peak ticks per second"
            value={figure(calibration?.peakTicksPerSecond)}
            hint="Your fastest movement during the run."
          />
          <DataRow
            label="Largest batch"
            value={figure(calibration?.maxTicksPerMessage)}
            hint="Most ticks in one message. The limit is 63."
          />
          <DataRow label="Touch felt" value={<SeenBadge seen={jog.touchOnSeen} />} />
          <DataRow label="Letting go felt" value={<SeenBadge seen={jog.touchOffSeen} />} />
        </DataList>
      </div>
    </Card>
  );
}
