import type { AppError, Result, Unsubscribe } from '@mc-dj/core';

/** Identifies a connected controller for as long as it stays plugged in. */
export type DeviceId = string;

/** One MIDI message exactly as the controller sent it. */
export interface RawMidi {
  /** Status byte followed by its data bytes, for example `[0x91, 0x07, 0x7f]`. */
  readonly bytes: Uint8Array;
  /** When the browser received it, in `performance.now()` milliseconds. */
  readonly timeMs: number;
}

/**
 * A controller as the app sees it: one input port and one output port paired up.
 * Ports are paired by name and manufacturer because browser port ids can change
 * between sessions.
 */
export interface MidiDevice {
  readonly id: DeviceId;
  readonly name: string;
  readonly manufacturer: string;
  /** True when the device can send us control movements. */
  readonly hasInput: boolean;
  /** True when we can send it messages, which is what lights LEDs. */
  readonly hasOutput: boolean;
}

export type DeviceChange =
  | { readonly kind: 'connected'; readonly device: MidiDevice }
  | { readonly kind: 'disconnected'; readonly device: MidiDevice };

export type MidiErrorKind =
  /** This browser has no Web MIDI (Safari, for example). */
  | 'unsupported'
  /** The person, or a browser policy, refused MIDI access. */
  | 'denied'
  /** The device id is not, or is no longer, connected. */
  | 'deviceNotFound'
  /** The device has no output port, so nothing can be sent to it. */
  | 'noOutput'
  /** The browser refused to send the bytes. */
  | 'sendFailed';

export type MidiError = AppError<MidiErrorKind>;

/**
 * The only doorway between MC-DJ and MIDI hardware.
 *
 * Everything above this port works with plain data, so it can be tested with a
 * fake transport and recorded messages instead of a real controller.
 */
export interface MidiTransport {
  /** Asks the browser for MIDI access. Call from a user gesture. Safe to call again. */
  connect(): Promise<Result<void, MidiError>>;
  /** The controllers connected right now. Empty until `connect` succeeds. */
  devices(): readonly MidiDevice[];
  /** Fires when a controller is plugged in or unplugged. */
  onDeviceChange(listener: (change: DeviceChange) => void): Unsubscribe;
  /** Fires for every message from one controller. Survives an unplug and replug of that device. */
  onMessage(id: DeviceId, listener: (message: RawMidi) => void): Unsubscribe;
  /** Sends bytes to a controller, for example to light an LED. */
  send(id: DeviceId, bytes: Uint8Array): Result<void, MidiError>;
}
