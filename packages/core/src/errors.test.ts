import { describe, expect, it } from 'vitest';
import { appError, describeUnknown } from './errors';

describe('appError', () => {
  it('omits cause when none is given', () => {
    expect(appError('denied', 'Access was denied')).toEqual({
      kind: 'denied',
      message: 'Access was denied',
    });
  });

  it('keeps the cause when given', () => {
    const cause = new Error('boom');
    expect(appError('failed', 'It failed', cause).cause).toBe(cause);
  });
});

describe('describeUnknown', () => {
  it('reads Error messages and strings, and falls back otherwise', () => {
    expect(describeUnknown(new Error('boom'))).toBe('boom');
    expect(describeUnknown('plain')).toBe('plain');
    expect(describeUnknown(42)).toBe('Unknown error');
  });
});
