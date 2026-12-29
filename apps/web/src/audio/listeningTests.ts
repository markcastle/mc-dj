import { toneFrequency, type ChannelPair } from '@mc-dj/audio';

/** Where the person heard a test sound. */
export type HeardAt = 'speakers' | 'headphones' | 'both' | 'nothing';

/** Names a listening test. Channel numbers start at 1, as they do on the hardware. */
export type ListeningTestId = `channel-${number}` | ChannelPair;

/** Every answer given so far. A test that has not been answered is absent. */
export type Answers = Readonly<Partial<Record<ListeningTestId, HeardAt>>>;

/** The probe call that makes a test's sound. */
export type TestSound =
  | { readonly type: 'channel'; readonly channelIndex: number }
  | { readonly type: 'pair'; readonly pair: ChannelPair };

/** One sound to play, and to ask about. */
export interface ListeningTest {
  readonly id: ListeningTestId;
  readonly label: string;
  /** The pitch or pitches, so that the person knows what to listen for. */
  readonly pitch: string;
  readonly sound: TestSound;
}

/** The possible answers, in the order they are offered. */
export const HEARD_AT_OPTIONS: readonly { readonly value: HeardAt; readonly label: string }[] = [
  { value: 'speakers', label: 'Speakers only' },
  { value: 'headphones', label: 'Headphones only' },
  { value: 'both', label: 'Both' },
  { value: 'nothing', label: 'Nothing' },
];

/** The test for one channel, numbered from 1. */
export const channelTestId = (channelNumber: number): ListeningTestId => `channel-${channelNumber}`;

const PAIRS = [
  { pair: 'master', label: 'Master pair (1-2)', channels: [0, 1] },
  { pair: 'cue', label: 'Cue pair (3-4)', channels: [2, 3] },
] as const;

const hertz = (channelIndex: number): string => String(Math.round(toneFrequency(channelIndex)));

/** Lists the tests an output can run: every channel, then each pair it has both channels for. */
export const buildListeningTests = (channelCount: number): readonly ListeningTest[] => [
  ...Array.from({ length: channelCount }, (_, channelIndex): ListeningTest => ({
    id: channelTestId(channelIndex + 1),
    label: `Channel ${channelIndex + 1}`,
    pitch: `${hertz(channelIndex)} Hz`,
    sound: { type: 'channel', channelIndex },
  })),
  ...PAIRS.filter(({ channels }) => channels[1] < channelCount).map(
    ({ pair, label, channels }): ListeningTest => ({
      id: pair,
      label,
      pitch: `${hertz(channels[0])} and ${hertz(channels[1])} Hz`,
      sound: { type: 'pair', pair },
    }),
  ),
];
