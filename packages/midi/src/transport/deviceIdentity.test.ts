import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { deviceIdFor } from './deviceIdentity';

describe('deviceIdFor', () => {
  it('gives different controllers different ids, whatever their names contain', async () => {
    const text = fc.string({ unit: fc.constantFrom('a', '/', '#', '2', '%', 'F') });
    const device = fc.tuple(text, text, fc.integer({ min: 1, max: 3 }));
    await fc.assert(
      fc.property(device, device, (a, b) => {
        const [idA, idB] = [a, b].map(([name, manufacturer, ordinal]) =>
          deviceIdFor({ name, manufacturer }, ordinal),
        );
        expect(idA === idB).toBe(JSON.stringify(a) === JSON.stringify(b));
      }),
    );
  });
});
