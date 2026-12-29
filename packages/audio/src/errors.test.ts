import { describe, expect, it } from 'vitest';
import { fromThrown } from './errors';

const named = (name: string) => Object.assign(new Error('boom'), { name });

describe('fromThrown', () => {
  it.each([
    ['NotAllowedError', 'notAllowed'],
    ['NotFoundError', 'deviceNotFound'],
    ['OverconstrainedError', 'deviceNotFound'],
    ['AbortError', 'captureFailed'],
  ])('maps %s to %s and keeps the cause', (name, kind) => {
    const thrown = named(name);
    expect(fromThrown(thrown, 'captureFailed', 'Doing it')).toMatchObject({ kind, cause: thrown });
  });

  it('copes with something that is not an Error', () => {
    expect(fromThrown('odd', 'contextFailed', 'Doing it')).toEqual({
      kind: 'contextFailed',
      message: 'Doing it: odd',
      cause: 'odd',
    });
  });
});
