interface ChannelMessage {
  /** Zero-based: the channel a manual calls 1 is 0 here, matching the status byte. */
  readonly channel: number;
  /** The bytes after the status byte, unchanged. */
  readonly data: readonly number[];
}

/** A button or pad was pressed. */
export interface NoteOn extends ChannelMessage {
  readonly kind: 'noteOn';
  readonly note: number;
  /** 1 to 127. Velocity 0 is reported as {@link NoteOff}. */
  readonly velocity: number;
}

/** A button or pad was released. Includes note-on with velocity 0, which means the same. */
export interface NoteOff extends ChannelMessage {
  readonly kind: 'noteOff';
  readonly note: number;
  readonly velocity: number;
}

/** A knob, fader or jog wheel moved. */
export interface ControlChange extends ChannelMessage {
  readonly kind: 'controlChange';
  readonly controller: number;
  readonly value: number;
}

/** A 14-bit bend, used by some controllers for pitch faders. */
export interface PitchBend extends ChannelMessage {
  readonly kind: 'pitchBend';
  /** 0 to 16383, with 8192 at the centre. */
  readonly value: number;
}

/** Anything else, including system messages and malformed bytes. */
export interface OtherMessage {
  readonly kind: 'other';
  /** `null` when the message is not tied to a channel. */
  readonly channel: number | null;
  /** The bytes after the first one, unchanged. */
  readonly data: readonly number[];
}

/** What a MIDI message means, for display or for deciding what to do with it. */
export type ParsedMidi = NoteOn | NoteOff | ControlChange | PitchBend | OtherMessage;

const isStatusByte = (byte: number): boolean => byte >= 0x80;
const isChannelStatus = (byte: number): boolean => isStatusByte(byte) && byte < 0xf0;

/**
 * Describes one MIDI message.
 *
 * It accepts any bytes and never throws, because a monitor must be able to show
 * exactly the messages that are wrong. Truncated, over-long or invalid messages come
 * back as `other`.
 *
 * @example
 * ```ts
 * parseMidiMessage(Uint8Array.of(0x91, 0x07, 0x7f));
 * // { kind: 'noteOn', channel: 1, note: 7, velocity: 127, data: [7, 127] }
 * ```
 */
export const parseMidiMessage = (bytes: Uint8Array): ParsedMidi => {
  const [status = 0, ...data] = bytes;
  const channel = isChannelStatus(status) ? status & 0x0f : null;
  const other: OtherMessage = { kind: 'other', channel, data };

  const [first, second, ...extra] = data;
  if (channel === null || first === undefined || second === undefined) return other;
  if (extra.length > 0 || isStatusByte(first) || isStatusByte(second)) return other;

  switch (status & 0xf0) {
    case 0x80:
      return { kind: 'noteOff', channel, note: first, velocity: second, data };
    case 0x90:
      return {
        kind: second === 0 ? 'noteOff' : 'noteOn',
        channel,
        note: first,
        velocity: second,
        data,
      };
    case 0xb0:
      return { kind: 'controlChange', channel, controller: first, value: second, data };
    case 0xe0:
      return { kind: 'pitchBend', channel, value: first | (second << 7), data };
    default:
      return other;
  }
};
