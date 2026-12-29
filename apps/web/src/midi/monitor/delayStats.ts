/** How long messages waited before our code saw them, in milliseconds. */
export interface DelayStats {
  readonly min: number;
  readonly median: number;
  readonly p95: number;
  readonly max: number;
  readonly samples: number;
}

/**
 * Summarises delays, or returns null when there are none.
 *
 * Percentiles use the nearest rank, so every figure is a delay that really happened.
 */
export const delayStats = (delays: readonly number[]): DelayStats | null => {
  const sorted = delays.toSorted((a, b) => a - b);
  const [min] = sorted;
  if (min === undefined) return null;
  const rank = (share: number) => sorted[Math.ceil(share * sorted.length) - 1] ?? min;
  return { min, median: rank(0.5), p95: rank(0.95), max: rank(1), samples: sorted.length };
};
