import type { EnvironmentGlobals, NavigatorLike, PermissionsLike, WindowLike } from './types';

/** Test helper: a Permissions API that gives the same answer to every question. */
export const permissionsAnswering = (state: string): PermissionsLike => ({
  query: () => Promise.resolve({ state }),
});

/** Test helper: a browser with everything MC-DJ needs. Override parts to take things away. */
export const capableGlobals = (
  overrides: { navigator?: Partial<NavigatorLike>; window?: Partial<WindowLike> } = {},
): EnvironmentGlobals => ({
  navigator: {
    userAgent: 'test agent',
    userAgentData: { platform: 'Windows', brands: [{ brand: 'Google Chrome', version: '150' }] },
    requestMIDIAccess: () => undefined,
    storage: { getDirectory: () => undefined },
    gpu: {},
    wakeLock: {},
    permissions: permissionsAnswering('granted'),
    ...overrides.navigator,
  },
  window: {
    isSecureContext: true,
    crossOriginIsolated: true,
    AudioContext: { prototype: { audioWorklet: {}, setSinkId: () => undefined } },
    SharedArrayBuffer: () => undefined,
    showDirectoryPicker: () => undefined,
    ...overrides.window,
  },
});
