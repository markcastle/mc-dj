import type { AppError, Result } from '@mc-dj/core';
import { encodeLed, formatHex, type CompiledProfile } from '@mc-dj/midi';
import type { Scheduler } from '../session/scheduler';

/** How long each light stays on during a sweep. Long enough to see, short enough to wait for. */
export const SWEEP_STEP_MS = 600;
/** Routine messages kept in the log. Messages typed by hand are never dropped. */
export const SENT_LOG_LIMIT = 200;

/** What the person saw. `dark` means the light did not come on, or the wrong one did. */
export type LedVerdict = 'lit' | 'dark';

/** One message we tried to send. */
export interface SentMessage {
  readonly sequence: number;
  readonly timeMs: number;
  readonly hex: string;
  /** Why it was sent, for example the name of the light. */
  readonly purpose: string;
  /** Null when it was sent, otherwise why it was not. */
  readonly problem: string | null;
}

/** A message typed by hand, with what the person saw happen. */
export interface RawSend extends SentMessage {
  readonly note: string;
}

/** What the LEDs screen shows at one moment. */
export interface LedSnapshot {
  /** Lights we last switched on, by control id. */
  readonly lit: ReadonlySet<string>;
  readonly verdicts: ReadonlyMap<string, LedVerdict>;
  readonly sweeping: boolean;
  /** The most recent messages, oldest first. */
  readonly log: readonly SentMessage[];
  readonly rawSends: readonly RawSend[];
}

export interface LedBenchOptions {
  readonly compiled: CompiledProfile;
  readonly now: () => number;
  readonly scheduler: Scheduler;
  readonly send: (bytes: Uint8Array) => Result<void, AppError>;
  /** Called whenever there is something new to show. */
  readonly changed: () => void;
}

const nothingYet: LedSnapshot = {
  lit: new Set(),
  verdicts: new Map(),
  sweeping: false,
  log: [],
  rawSends: [],
};

/** Ids of the controls that have a light according to the profile, in profile order. */
export const ledControlIds = ({ profile }: CompiledProfile): readonly string[] =>
  profile.controls.flatMap((control) =>
    control.type === 'button' && control.led !== undefined ? [control.id] : [],
  );

/** Sends every message to the controller, and records what was sent and what it did. */
export class LedBench {
  readonly #options: LedBenchOptions;
  #state = nothingYet;
  #sequence = 0;
  #cancelStep: () => void = () => undefined;

  constructor(options: LedBenchOptions) {
    this.#options = options;
  }

  /** Sends bytes and logs the attempt, whether or not it worked. */
  send(bytes: Uint8Array, purpose: string): Result<void, AppError> {
    const { result, sent } = this.#attempt(bytes, purpose);
    this.#update({ log: [...this.#state.log, sent].slice(-SENT_LOG_LIMIT) });
    return result;
  }

  /** Sends a message typed by hand. It is kept for the report, with room for a note. */
  sendRaw(bytes: Uint8Array): void {
    const { sent } = this.#attempt(bytes, 'Typed by hand');
    this.#update({
      log: [...this.#state.log, sent].slice(-SENT_LOG_LIMIT),
      rawSends: [...this.#state.rawSends, { ...sent, note: '' }],
    });
  }

  /** Records what the person saw after a message typed by hand. */
  setNote(sequence: number, note: string): void {
    this.#update({
      rawSends: this.#state.rawSends.map((send) =>
        send.sequence === sequence ? { ...send, note } : send,
      ),
    });
  }

  /** Switches one light and returns whether the message could be sent. */
  setLight(controlId: string, on: boolean): boolean {
    const message = encodeLed(this.#options.compiled, controlId, on);
    if (!message.ok) return false;
    if (!this.send(message.value, `${controlId} ${on ? 'on' : 'off'}`).ok) return false;
    const lit = new Set(this.#state.lit);
    if (on) lit.add(controlId);
    else lit.delete(controlId);
    this.#update({ lit });
    return true;
  }

  /** Records what the person saw. Giving the same answer again takes it back. */
  setVerdict(controlId: string, verdict: LedVerdict): void {
    const verdicts = new Map(this.#state.verdicts);
    if (verdicts.get(controlId) === verdict) verdicts.delete(controlId);
    else verdicts.set(controlId, verdict);
    this.#update({ verdicts });
  }

  /** Lights every LED in turn, one at a time. Stops by itself if a message cannot be sent. */
  startSweep(): void {
    this.stopSweep();
    this.#update({ sweeping: true });
    this.#sweepFrom(ledControlIds(this.#options.compiled));
  }

  /** Stops a sweep and switches off the light it had reached. Does nothing otherwise. */
  stopSweep(): void {
    if (!this.#state.sweeping) return;
    this.#cancelStep();
    this.#update({ sweeping: false });
    this.allOff();
  }

  /** Switches off every light we switched on. */
  allOff(): void {
    for (const id of this.#state.lit) this.setLight(id, false);
  }

  /** Called when the controller is unplugged: its lights are off and a sweep cannot go on. */
  deviceGone(): void {
    this.#cancelStep();
    if (this.#state.sweeping || this.#state.lit.size > 0) {
      this.#update({ sweeping: false, lit: new Set() });
    }
  }

  /** Forgets everything without announcing it, for when another device is selected. */
  reset(): void {
    this.#cancelStep();
    this.#state = nothingYet;
  }

  /** Returns the same object until something changes. */
  snapshot(): LedSnapshot {
    return this.#state;
  }

  #sweepFrom([current, ...rest]: readonly string[]): void {
    this.allOff();
    if (current === undefined || !this.setLight(current, true)) {
      this.#update({ sweeping: false });
      return;
    }
    this.#cancelStep = this.#options.scheduler.after(SWEEP_STEP_MS, () => this.#sweepFrom(rest));
  }

  #attempt(bytes: Uint8Array, purpose: string) {
    const result = this.#options.send(bytes);
    this.#sequence += 1;
    const sent: SentMessage = {
      sequence: this.#sequence,
      timeMs: this.#options.now(),
      hex: formatHex(bytes),
      purpose,
      problem: result.ok ? null : result.error.message,
    };
    return { result, sent };
  }

  #update(change: Partial<LedSnapshot>): void {
    this.#state = { ...this.#state, ...change };
    this.#options.changed();
  }
}
