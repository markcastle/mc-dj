import type { RawMidi } from '../types';
import { addressKey, isPress } from './address';
import type { CompiledProfile } from './compileProfile';
import type { ControlEvent, ControlEventDetail } from './controlEvent';
import { FourteenBitPairer, type Half } from './FourteenBitPairer';
import type { Route } from './routes';

/** Reads a 7-bit two's-complement byte: 1 is one step clockwise, 127 is one step back. */
export const decodeRelative7 = (value: number): number => (value < 64 ? value : value - 128);

/**
 * Translates raw MIDI from one controller into {@link ControlEvent}s.
 *
 * It keeps state only for 14-bit controls, which need two messages per value. Use one
 * decoder per connected controller and a new one after a reconnect.
 */
export class ProfileDecoder {
  readonly #compiled: CompiledProfile;
  readonly #pairers = new Map<string, FourteenBitPairer>();

  constructor(compiled: CompiledProfile) {
    this.#compiled = compiled;
  }

  /**
   * Decodes one message. Never throws, whatever the bytes.
   *
   * Null means "nothing to act on": either the profile does not know the address, or this
   * is the first half of a 14-bit value. `CoverageTracker.recordUnknown` tells them apart.
   */
  decode(message: RawMidi): ControlEvent | null {
    const [status, data1, data2] = message.bytes;
    if (message.bytes.length !== 3) return null;
    if (status === undefined || data1 === undefined || data2 === undefined) return null;
    if (data2 > 127) return null;

    const route = this.#compiled.routes.get(addressKey(status, data1));
    if (route === undefined) return null;

    const detail = this.#detail(route, status, data2, message.timeMs);
    if (detail === null) return null;

    const { id, deck } = route.control;
    return {
      controlId: id,
      ...(deck === undefined ? {} : { deck }),
      shift: route.shift,
      timeMs: message.timeMs,
      ...detail,
    };
  }

  #detail(route: Route, status: number, value: number, timeMs: number): ControlEventDetail | null {
    switch (route.role) {
      case 'button':
        return { kind: 'button', pressed: isPress(status, value) };
      case 'touch':
        return { kind: 'touch', touched: isPress(status, value) };
      case 'pad':
        return {
          kind: 'pad',
          mode: route.mode,
          index: route.control.index,
          pressed: isPress(status, value),
        };
      case 'absolute':
        return { kind: 'absolute', value: value / 127 };
      case 'relative':
        return { kind: 'relative', ticks: decodeRelative7(value) };
      case 'jog':
        return { kind: 'jog', surface: route.control.surface, ticks: decodeRelative7(value) };
      case 'msb':
      case 'lsb':
        return this.#pair(route.control.id, route.role, value, timeMs);
    }
  }

  #pair(controlId: string, half: Half, value: number, timeMs: number): ControlEventDetail | null {
    let pairer = this.#pairers.get(controlId);
    if (pairer === undefined) {
      pairer = new FourteenBitPairer();
      this.#pairers.set(controlId, pairer);
    }
    const position = pairer.push(half, value, timeMs);
    return position === null ? null : { kind: 'absolute', value: position };
  }
}
