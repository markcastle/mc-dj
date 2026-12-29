import { channelTestId, type Answers, type HeardAt, type ListeningTestId } from './listeningTests';

/** Why a verdict was reached, for code that needs to act on it. */
export type RoutingVerdictCode =
  | 'independent'
  | 'needsAnswers'
  | 'tooFewChannels'
  | 'silentChannel'
  | 'swapped'
  | 'bleed'
  | 'misrouted';

/** The answer to "can master and cue play independently on this output?". */
export interface RoutingVerdict {
  readonly status: 'pass' | 'fail' | 'unknown';
  readonly code: RoutingVerdictCode;
  readonly title: string;
  /** The specific evidence, in plain English. */
  readonly reason: string;
}

/** What {@link assessRouting} decides from. */
export interface RoutingEvidence {
  /** How many channels the probe could open. */
  readonly channelCount: number;
  readonly answers: Answers;
}

/** Something MC-DJ could do when four independent channels are not available. */
export interface Fallback {
  readonly title: string;
  readonly detail: string;
}

interface Expectation {
  readonly id: ListeningTestId;
  readonly name: string;
  readonly expected: HeardAt;
}

/** Channels needed for a stereo master and a separate stereo cue. */
export const CHANNELS_NEEDED = 4;

/** Every one of these must be answered before a pass is possible. */
const CHANNEL_EXPECTATIONS: readonly Expectation[] = [
  { id: channelTestId(1), name: 'channel 1', expected: 'speakers' },
  { id: channelTestId(2), name: 'channel 2', expected: 'speakers' },
  { id: channelTestId(3), name: 'channel 3', expected: 'headphones' },
  { id: channelTestId(4), name: 'channel 4', expected: 'headphones' },
];

/** Optional extra evidence. A pair can hide one silent channel, so it never replaces the four. */
const PAIR_EXPECTATIONS: readonly Expectation[] = [
  { id: 'master', name: 'the master pair', expected: 'speakers' },
  { id: 'cue', name: 'the cue pair', expected: 'headphones' },
];

const EXPECTATIONS = [...CHANNEL_EXPECTATIONS, ...PAIR_EXPECTATIONS];

const listFormat = new Intl.ListFormat('en-GB', { type: 'conjunction' });
const namesOf = (items: readonly Expectation[]): string =>
  listFormat.format(items.map((item) => item.name));

const sentence = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
const wasOrWere = (items: readonly Expectation[]): string => (items.length === 1 ? 'was' : 'were');

const isSwapped = (answers: Answers): boolean =>
  CHANNEL_EXPECTATIONS.every(({ id }) => answers[id] !== undefined) &&
  EXPECTATIONS.every(({ id, expected }) => {
    const answer = answers[id];
    const opposite = expected === 'speakers' ? 'headphones' : 'speakers';
    return answer === undefined || answer === opposite;
  });

const findProblem = (answers: Answers): RoutingVerdict | undefined => {
  const heardAt = (place: HeardAt) =>
    EXPECTATIONS.filter(({ id, expected }) => answers[id] === place && place !== expected);
  const silent = heardAt('nothing');
  const both = heardAt('both');
  const wrongSide = [...heardAt('speakers'), ...heardAt('headphones')];

  // Everything that went wrong is described, whichever problem gives the verdict its title.
  const evidence = [
    silent.length > 0 && sentence(`${namesOf(silent)} made no sound`),
    both.length > 0 &&
      sentence(
        `${namesOf(both)} ${wasOrWere(both)} heard in the speakers and the headphones at once`,
      ),
    ...wrongSide.map(({ id, name, expected }) =>
      sentence(`${name} came out of the ${answers[id] ?? ''} instead of the ${expected}`),
    ),
  ]
    .filter((text) => text !== false)
    .join(' ');

  if (isSwapped(answers)) {
    return {
      status: 'fail',
      code: 'swapped',
      title: 'Master and cue are independent, but swapped',
      reason:
        'Channels 1-2 came out of the headphones and channels 3-4 out of the speakers. Check that the speakers and headphones are in the right sockets, then test again.',
    };
  }
  if (silent.length > 0) {
    return {
      status: 'fail',
      code: 'silentChannel',
      title: 'Some sound never arrived',
      reason: `${evidence} Check the volume controls and cables, then play it again. You can change your answer.`,
    };
  }
  if (both.length > 0) {
    return {
      status: 'fail',
      code: 'bleed',
      title: 'Master and cue are mixed together',
      reason: evidence,
    };
  }
  if (wrongSide.length > 0) {
    return {
      status: 'fail',
      code: 'misrouted',
      title: 'Sound came out of the wrong place',
      reason: evidence,
    };
  }
  return undefined;
};

/**
 * Decides whether master and cue are independent, using only what the person heard.
 *
 * It passes when channels 1 and 2 were each heard only on the speakers, channels 3 and 4 each
 * only in the headphones, and no pair test contradicts that. One wrong answer is enough to
 * fail. Too few channels fails without any listening, because no answer could change it.
 */
export const assessRouting = ({ channelCount, answers }: RoutingEvidence): RoutingVerdict => {
  if (channelCount < CHANNELS_NEEDED) {
    return {
      status: 'fail',
      code: 'tooFewChannels',
      title: 'Not enough channels for an independent cue',
      reason: `Only ${channelCount} output ${channelCount === 1 ? 'channel is' : 'channels are'} available and four are needed, so the headphones cannot have their own stereo sound on this output.`,
    };
  }
  const problem = findProblem(answers);
  if (problem) return problem;

  const waiting = CHANNEL_EXPECTATIONS.filter(({ id }) => answers[id] === undefined);
  if (waiting.length > 0) {
    return {
      status: 'unknown',
      code: 'needsAnswers',
      title: 'Not enough answers yet',
      reason: `Play ${namesOf(waiting)} and record where you heard ${waiting.length === 1 ? 'it' : 'each one'}.`,
    };
  }
  return {
    status: 'pass',
    code: 'independent',
    title: 'Master and cue play independently',
    reason:
      'Channels 1-2 were heard only on the speakers and channels 3-4 only in the headphones, so a private stereo cue works on this output.',
  };
};

const SPLIT_MONO: Fallback = {
  title: 'Split mono cue',
  detail:
    'One stereo output carries both: the master in mono on the left and the cue in mono on the right. It needs a splitter cable.',
};

const SECOND_DEVICE: Fallback = {
  title: 'A second output device',
  detail:
    'The master plays through one device and the cue through another, such as the headphone socket on the computer. The two can drift slightly apart in time.',
};

const SWAP_PAIRS: Fallback = {
  title: 'Swap the pairs in software',
  detail:
    'If the wiring is right, sending the master to channels 3-4 and the cue to channels 1-2 would still give a private stereo cue.',
};

/** The alternatives to offer for a verdict, best first. Empty unless the verdict is a failure. */
export const fallbacksFor = (
  { status, code }: RoutingVerdict,
  channelCount: number,
): readonly Fallback[] => {
  if (status !== 'fail') return [];
  if (code === 'swapped') return [SWAP_PAIRS];
  return channelCount >= 2 ? [SPLIT_MONO, SECOND_DEVICE] : [SECOND_DEVICE];
};

/** Says what a reported channel count means for an independent cue. */
export const describeChannelCount = (channelCount: number): string => {
  if (channelCount >= CHANNELS_NEEDED) {
    return 'Four or more channels, so an independent cue is possible. Confirm it by ear in step 3.';
  }
  if (channelCount === 2) {
    return 'The operating system or browser exposes only stereo for this device, so an independent stereo cue is not possible as things stand.';
  }
  return 'Fewer than the four channels needed, so an independent stereo cue is not possible as things stand.';
};
