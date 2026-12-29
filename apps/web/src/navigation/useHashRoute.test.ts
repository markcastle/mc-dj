// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hrefFor, resolveRoute, useHashRoute, type RouteIds } from './useHashRoute';

const ids: RouteIds = ['environment', 'midi'];

const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

afterEach(() => {
  window.location.hash = '';
});

describe('resolveRoute', () => {
  it.each([
    ['#/midi', 'midi'],
    ['', 'environment'],
    ['#/nonsense', 'environment'],
    ['#midi', 'environment'],
  ])('resolves %j to %s', (hash, expected) => {
    expect(resolveRoute(hash, ids)).toBe(expected);
  });
});

it('follows the address bar', () => {
  const { result } = renderHook(() => useHashRoute(ids));
  expect(result.current).toBe('environment');
  goTo(hrefFor('midi'));
  expect(result.current).toBe('midi');
  goTo('#/nonsense');
  expect(result.current).toBe('environment');
});
