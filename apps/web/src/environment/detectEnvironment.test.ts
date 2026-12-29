import { expect, it } from 'vitest';
import { detectEnvironment } from './detectEnvironment';
import { capableGlobals } from './testGlobals';

it('passes every check in a capable browser', () => {
  const facts = detectEnvironment(capableGlobals());
  expect(facts).toMatchObject({
    browser: { name: 'Google Chrome', version: '150' },
    os: 'Windows',
    userAgent: 'test agent',
    secureContext: { available: true, status: 'pass' },
    crossOriginIsolated: { available: true, status: 'pass' },
  });
  expect(facts.features).toHaveLength(8);
  expect(facts.features.every((feature) => feature.status === 'pass')).toBe(true);
});

it('fails everything required and only warns about WebGPU in a bare browser', () => {
  const facts = detectEnvironment({
    navigator: { userAgent: '' },
    window: { isSecureContext: false, crossOriginIsolated: false },
  });
  expect(facts.secureContext.status).toBe('fail');
  expect(facts.crossOriginIsolated.status).toBe('fail');
  expect(Object.fromEntries(facts.features.map(({ id, status }) => [id, status]))).toEqual({
    webMidi: 'fail',
    audioWorklet: 'fail',
    setSinkId: 'fail',
    sharedArrayBuffer: 'fail',
    opfs: 'fail',
    fileSystemAccess: 'fail',
    webGpu: 'warn',
    wakeLock: 'fail',
  });
});

it('finds inherited AudioContext members without triggering their getters', () => {
  const base = {
    get audioWorklet(): never {
      throw new TypeError('Illegal invocation');
    },
  };
  const prototype = Object.create(base) as object;
  const { features } = detectEnvironment(
    capableGlobals({ window: { AudioContext: { prototype } } }),
  );
  const available = (id: string) => features.find((feature) => feature.id === id)?.available;
  expect(available('audioWorklet')).toBe(true);
  expect(available('setSinkId')).toBe(false);
});
