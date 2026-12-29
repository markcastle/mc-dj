import { contractIssues } from './contract';
import { type Route, addressClaims } from './routes';
import type { Control, Profile } from './schema';

/** A profile indexed for constant-time lookups. Build it once per connected controller. */
export interface CompiledProfile {
  readonly profile: Profile;
  /** Incoming address to meaning. Keys come from `addressKey(status, data1)`. */
  readonly routes: ReadonlyMap<number, Route>;
  readonly controls: ReadonlyMap<string, Control>;
}

/**
 * Indexes a profile so that decoding a message costs one `Map` lookup, however many
 * controls there are. A fast jog wheel can send hundreds of messages a second.
 *
 * @throws When the profile breaks the contract. Data from outside the app must go
 * through `parseProfile` first, so reaching this is a programming mistake.
 */
export const compileProfile = (profile: Profile): CompiledProfile => {
  const issues = contractIssues(profile);
  if (issues.length > 0) {
    throw new Error(`Cannot compile profile "${profile.id}": ${issues.join('; ')}`);
  }
  return {
    profile,
    routes: new Map(addressClaims(profile).map(({ key, route }) => [key, route])),
    controls: new Map(profile.controls.map((control) => [control.id, control])),
  };
};
