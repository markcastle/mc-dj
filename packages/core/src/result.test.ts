import { describe, expect, it } from 'vitest';
import { err, mapResult, ok, unwrapOr } from './result';

describe('Result', () => {
  it('wraps a success value', () => {
    expect(ok(3)).toEqual({ ok: true, value: 3 });
  });

  it('wraps a failure', () => {
    expect(err('nope')).toEqual({ ok: false, error: 'nope' });
  });

  it('maps a success and passes a failure through', () => {
    expect(mapResult(ok(2), (n) => n * 2)).toEqual(ok(4));
    const failure = err('nope');
    expect(mapResult(failure, (n: number) => n * 2)).toBe(failure);
  });

  it('unwraps with a fallback', () => {
    expect(unwrapOr(ok(1), 9)).toBe(1);
    expect(unwrapOr(err('nope'), 9)).toBe(9);
  });
});
