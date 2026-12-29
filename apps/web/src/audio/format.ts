/** Formats a duration for display, for example "12.3 ms". */
export const formatMs = (milliseconds: number): string => `${milliseconds.toFixed(1)} ms`;

/** Formats a share between 0 and 1 as a whole percentage. */
export const formatPercent = (share: number): string => `${Math.round(share * 100)}%`;
