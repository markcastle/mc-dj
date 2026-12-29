import { identifyBrowser, identifyOs } from './identifyBrowser';
import type { EnvironmentCheck, EnvironmentFacts, EnvironmentGlobals } from './types';

interface CheckDefinition {
  readonly id: string;
  readonly label: string;
  readonly why: string;
  /** Optional things only cause a warning when they are missing. */
  readonly optional?: true;
  readonly isAvailable: (globals: EnvironmentGlobals) => boolean;
}

/** Looks a member up without reading it, as reading some prototype getters throws. */
const audioContextHas = ({ window }: EnvironmentGlobals, member: string): boolean =>
  window.AudioContext !== undefined && member in window.AudioContext.prototype;

const secureContext: CheckDefinition = {
  id: 'secureContext',
  label: 'Secure page',
  why: 'Browsers only allow controller and audio device access on https or localhost.',
  isAvailable: ({ window }) => window.isSecureContext,
};

const crossOriginIsolated: CheckDefinition = {
  id: 'crossOriginIsolated',
  label: 'Cross-origin isolation',
  why: 'Unlocks shared memory. The web server turns it on by sending two headers.',
  isAvailable: ({ window }) => window.crossOriginIsolated,
};

const features: readonly CheckDefinition[] = [
  {
    id: 'webMidi',
    label: 'Web MIDI',
    why: 'Reads the jog wheels, faders and pads, and lights the LEDs.',
    isAvailable: ({ navigator }) => navigator.requestMIDIAccess !== undefined,
  },
  {
    id: 'audioWorklet',
    label: 'AudioWorklet',
    why: 'Runs the mixing engine on its own thread so the sound does not stutter.',
    isAvailable: (globals) => audioContextHas(globals, 'audioWorklet'),
  },
  {
    id: 'setSinkId',
    label: 'Output device choice',
    why: 'Sends sound to the controller instead of the computer speakers.',
    isAvailable: (globals) => audioContextHas(globals, 'setSinkId'),
  },
  {
    id: 'sharedArrayBuffer',
    label: 'Shared memory',
    why: 'Passes audio between threads without copying it, which keeps delay low.',
    isAvailable: ({ window }) => window.SharedArrayBuffer !== undefined,
  },
  {
    id: 'opfs',
    label: 'Private file storage',
    why: 'Keeps analysed tracks on this computer so they load quickly next time.',
    isAvailable: ({ navigator }) => navigator.storage?.getDirectory !== undefined,
  },
  {
    id: 'fileSystemAccess',
    label: 'Music folder access',
    why: 'Opens your music folder directly, with nothing uploaded.',
    isAvailable: ({ window }) => window.showDirectoryPicker !== undefined,
  },
  {
    id: 'webGpu',
    label: 'WebGPU',
    why: 'Optional. Speeds up track analysis and visuals on the graphics card.',
    optional: true,
    isAvailable: ({ navigator }) => navigator.gpu !== undefined,
  },
  {
    id: 'wakeLock',
    label: 'Screen wake lock',
    why: 'Stops the screen from sleeping in the middle of a set.',
    isAvailable: ({ navigator }) => navigator.wakeLock !== undefined,
  },
];

const runCheck = (
  { id, label, why, optional, isAvailable }: CheckDefinition,
  globals: EnvironmentGlobals,
): EnvironmentCheck => {
  const available = isAvailable(globals);
  return { id, label, why, available, status: available ? 'pass' : optional ? 'warn' : 'fail' };
};

/**
 * Works out what the browser offers. It only looks for features and never calls them, so it
 * causes no permission prompts. A feature being present does not prove it works on this machine.
 */
export const detectEnvironment = (globals: EnvironmentGlobals): EnvironmentFacts => ({
  browser: identifyBrowser(globals.navigator),
  os: identifyOs(globals.navigator),
  userAgent: globals.navigator.userAgent,
  secureContext: runCheck(secureContext, globals),
  crossOriginIsolated: runCheck(crossOriginIsolated, globals),
  features: features.map((feature) => runCheck(feature, globals)),
});
