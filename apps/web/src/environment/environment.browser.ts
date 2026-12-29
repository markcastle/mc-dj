import type { EnvironmentGlobals } from './types';

/** The real browser, for use outside tests. */
export const browserGlobals: EnvironmentGlobals = { navigator, window };
