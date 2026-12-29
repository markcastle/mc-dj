import type { CompiledProfile, ControlEvent } from '../profile';
import { addressKey } from '../profile/address';
import type { RawMidi } from '../types';
import { requiredSteps, stepsShownBy } from './coverageSteps';
import { type UnknownAddress, UnknownMessages } from './UnknownMessages';

/** `partial` means some but not all of the required movements have been seen. */
export type CoverageStatus = 'untested' | 'partial' | 'passed';

/** Test progress for one control. */
export interface ControlCoverage {
  readonly controlId: string;
  readonly status: CoverageStatus;
  /** Movements still to do, ready to show as hints: `['release']`, `['maximum']`. */
  readonly remaining: readonly string[];
  /** True once the control was also seen on the Shift layer. Not needed to pass. */
  readonly shiftSeen: boolean;
}

/** An immutable picture of a test session. Later messages never change it. */
export interface CoverageSnapshot {
  /** One entry per control, in profile order. */
  readonly controls: readonly ControlCoverage[];
  readonly unknown: readonly UnknownAddress[];
  readonly passed: number;
  readonly total: number;
  /** Share of controls that passed, from 0 to 1. */
  readonly progress: number;
}

interface Tally {
  readonly required: readonly string[];
  readonly seen: Set<string>;
  shiftSeen: boolean;
}

const coverageOf = (controlId: string, tally: Tally): ControlCoverage => {
  const remaining = tally.required.filter((step) => !tally.seen.has(step));
  const untouched = tally.seen.size === 0;
  const status = remaining.length === 0 ? 'passed' : untouched ? 'untested' : 'partial';
  return Object.freeze({
    controlId,
    status,
    remaining: Object.freeze(remaining),
    shiftSeen: tally.shiftSeen,
  });
};

/**
 * Records which controls have been proven to work during a diagnostic session.
 *
 * Feed it every message: `event ? recordEvent(event) : recordUnknown(message)`.
 * `snapshot()` returns the same object until something changes, so it can be used
 * directly with React's `useSyncExternalStore`.
 */
export class CoverageTracker {
  readonly #compiled: CompiledProfile;
  readonly #tallies: ReadonlyMap<string, Tally>;
  readonly #unknown = new UnknownMessages();
  #snapshot: CoverageSnapshot | null = null;

  constructor(compiled: CompiledProfile) {
    this.#compiled = compiled;
    this.#tallies = new Map(
      compiled.profile.controls.map((control) => [
        control.id,
        { required: requiredSteps(control), seen: new Set<string>(), shiftSeen: false },
      ]),
    );
  }

  /** Counts a decoded event towards its control. Events from another profile are ignored. */
  recordEvent(event: ControlEvent): void {
    const tally = this.#tallies.get(event.controlId);
    if (tally === undefined) return;
    const newSteps = stepsShownBy(event).filter((step) => !tally.seen.has(step));
    const newShift = event.shift && !tally.shiftSeen;
    if (newSteps.length === 0 && !newShift) return;

    for (const step of newSteps) tally.seen.add(step);
    tally.shiftSeen ||= event.shift;
    this.#snapshot = null;
  }

  /**
   * Counts a message the decoder returned null for.
   *
   * Messages from an address the profile does know are skipped: the decoder also returns
   * null for the first half of a 14-bit value, which is not unknown.
   */
  recordUnknown(message: RawMidi): void {
    const [status, data1] = message.bytes;
    if (status !== undefined && data1 !== undefined) {
      if (this.#compiled.routes.has(addressKey(status, data1))) return;
    }
    this.#unknown.record(message.bytes);
    this.#snapshot = null;
  }

  /** The current state of the session. */
  snapshot(): CoverageSnapshot {
    this.#snapshot ??= this.#build();
    return this.#snapshot;
  }

  #build(): CoverageSnapshot {
    const controls = [...this.#tallies].map(([id, tally]) => coverageOf(id, tally));
    const passed = controls.filter(({ status }) => status === 'passed').length;
    const total = controls.length;
    return Object.freeze({
      controls: Object.freeze(controls),
      unknown: this.#unknown.list(),
      passed,
      total,
      progress: total === 0 ? 0 : passed / total,
    });
  }
}
