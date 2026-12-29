import { type AppError, type Result, appError, err, ok } from '@mc-dj/core';
import { contractIssues } from './contract';
import { type Profile, profileSchema } from './schema';

export type ProfileErrorKind =
  /** A field is missing, misspelt or has the wrong type or range. */
  | 'invalidShape'
  /** Each field is fine alone, but together they contradict each other. */
  | 'invalidContract';

/** Why a profile was rejected. `issues` has one readable line per problem, for display as a list. */
export interface ProfileError extends AppError<ProfileErrorKind> {
  readonly issues: readonly string[];
}

const profileError = (kind: ProfileErrorKind, issues: readonly string[]): ProfileError => ({
  ...appError(kind, `This controller profile is not valid. ${issues.join('. ')}.`),
  issues,
});

const formatPath = (path: readonly PropertyKey[]): string =>
  path.reduce<string>((text, part) => {
    if (typeof part === 'number') return `${text}[${part}]`;
    return text === '' ? String(part) : `${text}.${String(part)}`;
  }, '') || 'profile';

/**
 * Turns untrusted JSON into a {@link Profile} that is safe to compile.
 *
 * All problems of one kind are reported together, so the author of a profile can fix
 * them in one pass. Contract problems are only looked for once the shape is right.
 */
export const parseProfile = (json: unknown): Result<Profile, ProfileError> => {
  const parsed = profileSchema.safeParse(json);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(
      ({ path, message }) => `${formatPath(path)}: ${message}`,
    );
    return err(profileError('invalidShape', issues));
  }
  const issues = contractIssues(parsed.data);
  return issues.length === 0 ? ok(parsed.data) : err(profileError('invalidContract', issues));
};
