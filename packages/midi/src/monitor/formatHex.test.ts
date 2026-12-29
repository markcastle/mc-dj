import { expect, it } from 'vitest';
import { formatHex } from './formatHex';

it('writes upper-case, two-digit, space-separated bytes', () => {
  expect(formatHex(Uint8Array.of(0x91, 0x07, 0x7f))).toBe('91 07 7F');
  expect(formatHex(new Uint8Array())).toBe('');
});
