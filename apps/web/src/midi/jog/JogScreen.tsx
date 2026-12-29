import { Card } from '../../ui';
import { profileTicksPerRev } from '../report/sections';
import { useMidiSession, useMidiState } from '../session/useMidiSession';
import { MidiScreen } from '../shared/MidiScreen';
import { CALIBRATION_TURNS, DECKS } from './JogBench';
import { JogDeckCard } from './JogDeckCard';

/** Measures how many ticks each jog wheel sends per turn, and checks its touch sensor. */
export function JogScreen() {
  const { jogs: bench, compiled } = useMidiSession();
  const jogs = useMidiState((state) => state.jogs);
  const canStart = useMidiState((state) => state.present && state.selected?.hasInput === true);

  return (
    <MidiScreen
      title="Jog wheels"
      summary="Measures how finely each wheel turns, so that scratching and nudging feel right."
    >
      <Card title="How to measure a wheel">
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Put a small piece of tape on the wheel, pointing straight up.</li>
          <li>Press Start for that deck.</li>
          <li>
            With your hand flat on top, turn the wheel exactly {CALIBRATION_TURNS} full turns
            clockwise. You can let go between turns.
          </li>
          <li>Take your hand off when the tape points straight up again, then press Stop.</li>
        </ol>
      </Card>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {DECKS.map((deck) => (
          <JogDeckCard
            key={deck}
            deck={deck}
            jog={jogs[deck]}
            expectedTicksPerRev={profileTicksPerRev(compiled, deck)}
            canStart={canStart}
            onStart={() => bench.start(deck)}
            onStop={() => bench.stop(deck)}
          />
        ))}
      </div>
    </MidiScreen>
  );
}
