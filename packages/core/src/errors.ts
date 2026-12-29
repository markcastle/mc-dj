/**
 * The shape every typed error in MC-DJ shares.
 *
 * `kind` is a string literal that callers switch on. `message` is written for a
 * person and is safe to show in the UI. `cause` keeps the original browser error
 * for logs and the diagnostic report.
 */
export interface AppError<K extends string = string> {
  readonly kind: K;
  readonly message: string;
  readonly cause?: unknown;
}

/** Builds an {@link AppError}, omitting `cause` when there is none. */
export const appError = <K extends string>(
  kind: K,
  message: string,
  cause?: unknown,
): AppError<K> => (cause === undefined ? { kind, message } : { kind, message, cause });

/** A best-effort readable description of anything that was thrown. */
export const describeUnknown = (thrown: unknown): string => {
  if (thrown instanceof Error) return thrown.message;
  if (typeof thrown === 'string') return thrown;
  return 'Unknown error';
};
