/**
 * How MC-DJ shares one audio output between the audience (master) and the DJ (cue).
 *
 * - `quad`: separate stereo master and stereo cue.
 * - `splitMono`: one stereo pair, master in the left ear and cue in the right.
 * - `stereoMaster`: master only, with no private cue.
 */
export type OutputStrategy = 'quad' | 'splitMono' | 'stereoMaster';

/** UI copy for one strategy. */
export interface OutputStrategyDescription {
  readonly title: string;
  readonly detail: string;
}

/** Plain-language copy for each strategy, written to be shown to a DJ. */
export const OUTPUT_STRATEGY_DESCRIPTIONS: Readonly<
  Record<OutputStrategy, OutputStrategyDescription>
> = {
  quad: {
    title: 'Independent master and cue',
    detail:
      'The browser sees at least four output channels. Channels 1-2 carry the master and channels 3-4 carry the headphone cue, both in stereo.',
  },
  splitMono: {
    title: 'Split mono cue',
    detail:
      'The browser sees only one stereo pair. The master plays in mono on the left and the cue plays in mono on the right.',
  },
  stereoMaster: {
    title: 'Master only',
    detail:
      'The browser sees fewer than two output channels, so there is no spare channel for a headphone cue.',
  },
};

/**
 * Picks the best strategy the output can support.
 *
 * `maxChannelCount` is what the browser reports, which can be lower than what the
 * hardware has. Finding that out is the reason the routing probe exists, so confirm a
 * `quad` answer by ear with `RoutingProbe.playTone`.
 */
export const chooseOutputStrategy = (maxChannelCount: number): OutputStrategy => {
  if (maxChannelCount >= 4) return 'quad';
  if (maxChannelCount >= 2) return 'splitMono';
  return 'stereoMaster';
};

/** Returns the UI copy for a strategy. */
export const describeOutputStrategy = (strategy: OutputStrategy): OutputStrategyDescription =>
  OUTPUT_STRATEGY_DESCRIPTIONS[strategy];
