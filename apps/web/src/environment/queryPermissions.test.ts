import { expect, it } from 'vitest';
import { queryPermissions } from './queryPermissions';
import { permissionsAnswering } from './testGlobals';

it.each(['granted', 'denied', 'prompt'])('passes on %s', async (state) => {
  expect(await queryPermissions(permissionsAnswering(state))).toEqual({
    midi: state,
    microphone: state,
  });
});

it('tolerates a browser that rejects one of the names', async () => {
  const query = ({ name }: { name: string }) =>
    name === 'midi'
      ? Promise.reject(new TypeError('unknown name'))
      : Promise.resolve({ state: 'prompt' });
  expect(await queryPermissions({ query })).toEqual({ midi: 'unavailable', microphone: 'prompt' });
});

it('reports unavailable for missing support and unfamiliar answers', async () => {
  const unavailable = { midi: 'unavailable', microphone: 'unavailable' };
  expect(await queryPermissions(undefined)).toEqual(unavailable);
  expect(await queryPermissions(permissionsAnswering('maybe'))).toEqual(unavailable);
});
