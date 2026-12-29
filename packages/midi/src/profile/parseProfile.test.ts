import { describe, expect, it } from 'vitest';
import { compileProfile } from './compileProfile';
import { parseProfile } from './parseProfile';
import type { Control, Profile } from './schema';
import { emptyProfile, testProfile } from './testProfile';

const issuesOf = (json: unknown): readonly string[] => {
  const result = parseProfile(json);
  return result.ok ? [] : result.error.issues;
};

const withControls = (controls: readonly Control[], extra: Partial<Profile> = {}): Profile => ({
  ...testProfile,
  controls,
  bindings: {},
  ...extra,
});

describe('parseProfile', () => {
  it('accepts a valid profile after a trip through JSON', () => {
    expect(parseProfile(JSON.parse(JSON.stringify(testProfile)))).toEqual({
      ok: true,
      value: testProfile,
    });
  });

  it.each([null, undefined, 42, 'text', []])('rejects %j without throwing', (json) => {
    const result = parseProfile(json);
    expect(result).toMatchObject({ ok: false, error: { kind: 'invalidShape' } });
    expect(issuesOf(json)[0]).toMatch(/^profile: /);
  });

  it('says where a shape problem is', () => {
    const broken = { ...testProfile, controls: [{ id: 'x', type: 'absolute', in: [16, 0] }] };
    expect(issuesOf(broken)).toEqual([expect.stringMatching(/^controls\[0\]\.in\[0\]: /)]);
  });

  it('rejects misspelt fields, other schema versions and pads without modes', () => {
    expect(issuesOf({ ...testProfile, controlz: [] })[0]).toContain('controlz');
    expect(issuesOf({ ...testProfile, schemaVersion: 2 })[0]).toContain('schemaVersion');
    const pad = { id: 'p', type: 'pad', index: 0, in: [6, 0], modes: {} };
    expect(issuesOf({ ...testProfile, controls: [pad] })[0]).toContain('at least one mode');
  });

  it('rejects two controls on one address', () => {
    const profile = withControls([
      { id: 'one', type: 'absolute', in: [1, 5] },
      { id: 'two', type: 'relative', in: [1, 5] },
    ]);
    expect(parseProfile(profile)).toMatchObject({ ok: false, error: { kind: 'invalidContract' } });
    expect(issuesOf(profile)).toEqual(['Controls "one" and "two" both use CC 5 on channel 1']);
  });

  it('rejects a control that uses one address twice', () => {
    const profile = withControls([{ id: 'tempo', type: 'absolute14', msb: [0, 8], lsb: [0, 8] }]);
    expect(issuesOf(profile)).toEqual(['Control "tempo" uses CC 8 on channel 0 more than once']);
  });

  it('rejects a name pattern that is not a regular expression', () => {
    expect(issuesOf({ ...testProfile, match: { namePattern: '(' } })).toEqual([
      'match.namePattern: Not a valid regular expression',
    ]);
  });

  it('rejects a control that collides with the Shift layer of another', () => {
    const profile = withControls([
      { id: 'one', type: 'button', in: [1, 5] },
      { id: 'two', type: 'button', in: [4, 5] },
    ]);
    expect(issuesOf(profile)).toEqual(['Controls "one" and "two" both use note 5 on channel 4']);
  });

  it('allows a note and a CC to share a number', () => {
    const profile = withControls([
      { id: 'one', type: 'button', in: [1, 5] },
      { id: 'two', type: 'absolute', in: [1, 5] },
    ]);
    expect(issuesOf(profile)).toEqual([]);
  });

  it('reports duplicate ids, notes above 127 and dangling bindings together', () => {
    const profile = withControls(
      [
        { id: 'same', type: 'button', in: [1, 5] },
        { id: 'same', type: 'button', in: [1, 6] },
        { id: 'pad', type: 'pad', index: 0, in: [6, 120], modes: { roll: 16 } },
      ],
      { bindings: { ghost: 'deck.A.play' } },
    );
    expect(issuesOf(profile)).toEqual([
      'Control id "same" is used more than once',
      'Control "pad" uses note 136 on channel 6, above 127',
      'Binding "ghost" does not name a control in this profile',
    ]);
  });
});

describe('compileProfile', () => {
  it('throws when an unparsed profile breaks the contract', () => {
    const profile = withControls([], { bindings: { ghost: 'x' } });
    expect(() => compileProfile(profile)).toThrow('Cannot compile profile "test"');
  });

  it('works without a Shift rule', () => {
    const unshifted = { ...emptyProfile, controls: testProfile.controls };
    expect([...compileProfile(unshifted).routes.values()].some(({ shift }) => shift)).toBe(false);
  });
});
