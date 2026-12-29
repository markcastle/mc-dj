import { parseMidiMessage } from '@mc-dj/midi';

/** One message in words, ready for a table row. A dash stands for "does not apply". */
export interface MessageDescription {
  readonly type: string;
  /** Counted from 1, as most MIDI tools and manuals do. */
  readonly channel: string;
  /** The same channel counted from 0, as profiles do. */
  readonly channelHint: string;
  /** Note or controller number, in hex and decimal. */
  readonly number: string;
  readonly value: string;
}

const NONE = '-';

/** Writes a byte as profiles and people need it: `0x07 (7)`. */
export const hexAndDecimal = (byte: number): string =>
  `0x${byte.toString(16).toUpperCase().padStart(2, '0')} (${byte})`;

/** Puts one MIDI message into words. Accepts any bytes, including malformed ones. */
export const describeMessage = (bytes: Uint8Array): MessageDescription => {
  const parsed = parseMidiMessage(bytes);
  const channel = {
    channel: parsed.channel === null ? NONE : String(parsed.channel + 1),
    channelHint: parsed.channel === null ? '' : `profile ${parsed.channel}`,
  };
  switch (parsed.kind) {
    case 'noteOn':
    case 'noteOff':
      return {
        type: parsed.kind === 'noteOn' ? 'Note on' : 'Note off',
        ...channel,
        number: hexAndDecimal(parsed.note),
        value: String(parsed.velocity),
      };
    case 'controlChange':
      return {
        type: 'Control change',
        ...channel,
        number: hexAndDecimal(parsed.controller),
        value: String(parsed.value),
      };
    case 'pitchBend':
      return { type: 'Pitch bend', ...channel, number: NONE, value: String(parsed.value) };
    case 'other':
      return { type: 'Other', ...channel, number: NONE, value: parsed.data.join(', ') || NONE };
  }
};
