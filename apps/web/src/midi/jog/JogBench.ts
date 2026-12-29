import type { DeckId } from '@mc-dj/core';
import { calibrateJog, type ControlEvent, type JogCalibration, type JogSample } from '@mc-dj/midi';

/** How many turns the person is asked for. Several turns average out where they stopped. */
export const CALIBRATION_TURNS = 5;

export const DECKS: readonly DeckId[] = ['A', 'B'];

/** Calibration of one deck's jog wheel. */
export interface JogDeckState {
  readonly phase: 'idle' | 'measuring' | 'done' | 'failed';
  /** Net movement of the top surface in this run. Positive is clockwise. */
  readonly topTicks: number;
  /** Net movement reported by the edge in this run. The top should not cause any. */
  readonly edgeTicks: number;
  /** Whether the touch sensor has ever reported a hand arriving, and leaving. */
  readonly touchOnSeen: boolean;
  readonly touchOffSeen: boolean;
  readonly calibration: JogCalibration | null;
  /** Why the last run could not be used. */
  readonly problem: string | null;
}

export type JogSnapshot = Readonly<Record<DeckId, JogDeckState>>;

const untouched: JogDeckState = {
  phase: 'idle',
  topTicks: 0,
  edgeTicks: 0,
  touchOnSeen: false,
  touchOffSeen: false,
  calibration: null,
  problem: null,
};

/** Measures the jog wheels, one guided run per deck. */
export class JogBench {
  readonly #changed: () => void;
  #samples: Record<DeckId, JogSample[]> = { A: [], B: [] };
  #state: JogSnapshot = { A: untouched, B: untouched };

  /** @param changed Called when the person starts or stops a run. */
  constructor(changed: () => void) {
    this.#changed = changed;
  }

  /** Begins a run. Anything measured before on this deck is replaced. */
  start(deck: DeckId): void {
    const { touchOnSeen, touchOffSeen } = this.#state[deck];
    this.#samples[deck] = [];
    this.#update(deck, { ...untouched, touchOnSeen, touchOffSeen, phase: 'measuring' });
    this.#changed();
  }

  /** Ends a run and works out the result. */
  stop(deck: DeckId): void {
    const result = calibrateJog(this.#samples[deck], CALIBRATION_TURNS);
    this.#samples[deck] = [];
    this.#update(
      deck,
      result.ok
        ? { phase: 'done', calibration: result.value }
        : { phase: 'failed', problem: this.#explain(deck, result.error.message) },
    );
    this.#changed();
  }

  /** Takes in one event. Touch counts at any time, movement only during a run. */
  record(event: ControlEvent): void {
    const { deck } = event;
    if (deck === undefined) return;
    const state = this.#state[deck];
    if (event.kind === 'touch') {
      this.#update(deck, event.touched ? { touchOnSeen: true } : { touchOffSeen: true });
    } else if (event.kind === 'jog' && state.phase === 'measuring') {
      if (event.surface === 'edge') {
        this.#update(deck, { edgeTicks: state.edgeTicks + event.ticks });
      } else {
        this.#samples[deck].push({ ticks: event.ticks, timeMs: event.timeMs });
        this.#update(deck, { topTicks: state.topTicks + event.ticks });
      }
    }
  }

  /** Forgets everything without announcing it, for when another device is selected. */
  reset(): void {
    this.#samples = { A: [], B: [] };
    this.#state = { A: untouched, B: untouched };
  }

  /** Returns the same object until something changes. */
  snapshot(): JogSnapshot {
    return this.#state;
  }

  #explain(deck: DeckId, message: string): string {
    const { topTicks, edgeTicks } = this.#state[deck];
    return Math.abs(edgeTicks) > Math.abs(topTicks)
      ? 'The wheel moved, but as its edge and not its top. Keep your palm flat on the top. If that does not help, switch Vinyl mode on and try again.'
      : message;
  }

  #update(deck: DeckId, change: Partial<JogDeckState>): void {
    this.#state = { ...this.#state, [deck]: { ...this.#state[deck], ...change } };
  }
}
