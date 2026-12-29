import { type AppError, type Result, appError, err, ok } from '@mc-dj/core';
import type { CompiledProfile } from './compileProfile';
import type { Profile } from './schema';

export type LedErrorKind =
  /** The profile has no control with that id. */
  | 'unknownControl'
  /** The control exists, but the profile describes no light for it. */
  | 'noLed';

export type LedError = AppError<LedErrorKind>;

/**
 * Builds the message that switches a button's light on or off.
 *
 * It only builds bytes. Sending them is the transport's job, which keeps this testable
 * without hardware. The light is addressed on the button's own (unshifted) channel.
 */
export const encodeLed = (
  compiled: CompiledProfile,
  controlId: string,
  on: boolean,
): Result<Uint8Array, LedError> => {
  const control = compiled.controls.get(controlId);
  if (control === undefined) {
    return err(appError('unknownControl', `This profile has no control called "${controlId}".`));
  }
  if (control.type !== 'button' || control.led === undefined) {
    return err(appError('noLed', `The profile describes no light for "${controlId}".`));
  }
  const { led } = control;
  return ok(Uint8Array.of(0x90 | control.in[0], led.note, on ? led.on : led.off));
};

/** The messages to send, in order, straight after connecting. Empty when none are needed. */
export const initMessages = (profile: Profile): readonly Uint8Array[] =>
  (profile.init ?? []).map((bytes) => Uint8Array.from(bytes));
