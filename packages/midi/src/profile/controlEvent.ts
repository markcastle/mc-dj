import type { DeckId } from '@mc-dj/core';

/** What every {@link ControlEvent} carries, whichever control produced it. */
export interface ControlEventBase {
  readonly controlId: string;
  /** Absent for controls shared by both decks, such as the crossfader. */
  readonly deck?: DeckId;
  /** True when the message arrived on the Shift layer. */
  readonly shift: boolean;
  /** Copied from the MIDI message, in `performance.now()` milliseconds. */
  readonly timeMs: number;
}

/** The part of a {@link ControlEvent} that depends on the kind of control. */
export type ControlEventDetail =
  | { readonly kind: 'button'; readonly pressed: boolean }
  /** Position of a knob or fader, from 0 to 1 whatever its resolution. */
  | { readonly kind: 'absolute'; readonly value: number }
  /** Encoder steps. Positive is clockwise. */
  | { readonly kind: 'relative'; readonly ticks: number }
  /** Jog movement. Positive is clockwise. */
  | { readonly kind: 'jog'; readonly surface: 'top' | 'edge'; readonly ticks: number }
  | { readonly kind: 'touch'; readonly touched: boolean }
  /** `index` counts pads from zero. `mode` is a mode name from the profile. */
  | {
      readonly kind: 'pad';
      readonly mode: string;
      readonly index: number;
      readonly pressed: boolean;
    };

/** One control movement in human terms, with every MIDI detail already removed. */
export type ControlEvent = ControlEventBase & ControlEventDetail;
