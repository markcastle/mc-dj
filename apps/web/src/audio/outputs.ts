import type { AudioOutputDevice } from '@mc-dj/audio';

const CONTROLLER_NAME = /inpulse|hercules|djcontrol/i;

/** Aliases for another output in the list. Naming the real one gives a clearer report. */
const ALIAS_IDS: readonly string[] = ['', 'default', 'communications'];

/** Stands for whichever output the operating system is using. Its empty id means "default". */
export const SYSTEM_DEFAULT: AudioOutputDevice = { id: '', label: 'System default output' };

/** Whether an output's name suggests that it is the Hercules controller. */
export const looksLikeController = (label: string): boolean => CONTROLLER_NAME.test(label);

/**
 * Prepares the browser's list for display. Every entry gets a readable name and a unique id,
 * and the system default is always offered, so there is something to open even when the
 * browser hides its devices or cannot list them.
 */
export const toOutputOptions = (
  devices: readonly AudioOutputDevice[],
): readonly AudioOutputDevice[] => {
  const named = devices
    .filter(({ id }) => id !== '')
    .map(({ id, label }, index) => ({
      id,
      label: label === '' ? `Output ${index + 1} (name hidden)` : label,
    }));
  return named.some(({ id }) => id === 'default') ? named : [SYSTEM_DEFAULT, ...named];
};

/** Picks the output to preselect: the controller when it can be recognised, else the first. */
export const preferredOutput = (
  options: readonly AudioOutputDevice[],
): AudioOutputDevice | undefined => {
  const controllers = options.filter(({ label }) => looksLikeController(label));
  return controllers.find(({ id }) => !ALIAS_IDS.includes(id)) ?? controllers[0] ?? options[0];
};
