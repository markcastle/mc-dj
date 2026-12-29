/**
 * A value that is either a success (`ok`) or a typed failure (`err`).
 *
 * MC-DJ returns `Result` from anything that can fail for a reason the caller
 * should handle (a denied permission, an unplugged device). Exceptions are kept
 * for programmer errors only, so a `try/catch` is never needed for expected failures.
 */
export type Result<T, E> = Ok<T> | Err<E>;

export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });

export const err = <E>(error: E): Err<E> => ({ ok: false, error });

/** Transforms the success value and leaves a failure untouched. */
export const mapResult = <T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> =>
  result.ok ? ok(fn(result.value)) : result;

/** Returns the success value, or `fallback` when the result is a failure. */
export const unwrapOr = <T, E>(result: Result<T, E>, fallback: T): T =>
  result.ok ? result.value : fallback;
