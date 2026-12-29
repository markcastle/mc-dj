import { type AddressClaim, addressClaims } from './routes';
import type { Profile } from './schema';

const describeClaim = ({ type, channel, number }: AddressClaim): string =>
  `${type === 'note' ? 'note' : 'CC'} ${number} on channel ${channel}`;

const duplicateIds = (profile: Profile): readonly string[] => {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const { id } of profile.controls) {
    if (seen.has(id)) repeated.add(id);
    seen.add(id);
  }
  return [...repeated].map((id) => `Control id "${id}" is used more than once`);
};

const outOfRange = (claims: readonly AddressClaim[]): readonly string[] =>
  claims
    .filter(({ number, route }) => number > 127 && !route.shift)
    .map((claim) => `Control "${claim.route.control.id}" uses ${describeClaim(claim)}, above 127`);

/** One line per clashing pair: a clash repeats on the Shift layer, and one line is enough to fix it. */
const addressConflicts = (claims: readonly AddressClaim[]): readonly string[] => {
  const owners = new Map<number, AddressClaim>();
  const issues = new Map<string, string>();
  for (const claim of claims) {
    const owner = owners.get(claim.key);
    if (owner === undefined) {
      owners.set(claim.key, claim);
      continue;
    }
    const [first, second] = [owner.route.control.id, claim.route.control.id];
    const pair = JSON.stringify([first, second]);
    if (issues.has(pair)) continue;
    const address = describeClaim(claim);
    issues.set(
      pair,
      first === second
        ? `Control "${first}" uses ${address} more than once`
        : `Controls "${first}" and "${second}" both use ${address}`,
    );
  }
  return [...issues.values()];
};

const danglingBindings = (profile: Profile): readonly string[] => {
  const ids = new Set(profile.controls.map(({ id }) => id));
  return Object.keys(profile.bindings)
    .filter((id) => !ids.has(id))
    .map((id) => `Binding "${id}" does not name a control in this profile`);
};

/**
 * Checks the rules a schema cannot express and returns one readable line per problem.
 *
 * An ambiguous address would make decoding depend on the order of the file, so it is
 * rejected here. Shift-layer addresses are included in that check.
 */
export const contractIssues = (profile: Profile): readonly string[] => {
  const claims = addressClaims(profile);
  return [
    ...duplicateIds(profile),
    ...outOfRange(claims),
    ...addressConflicts(claims),
    ...danglingBindings(profile),
  ];
};
