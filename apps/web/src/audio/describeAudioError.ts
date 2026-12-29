import type { AudioError, AudioErrorKind } from '@mc-dj/audio';

const ADVICE: Readonly<Partial<Record<AudioErrorKind, string>>> = {
  outputFailed: 'Check the USB cable and refresh the list of outputs, then try again.',
  notRunning: 'Check the USB cable, then open the output again.',
  contextFailed:
    'Close other programs that may be using this output, such as DJ software, then try again.',
  deviceNotFound: 'Check that it is plugged in, then try again.',
  notAllowed:
    'Allow the microphone for this page, using the icon beside the address, then try again.',
};

/** What the person can do about an audio failure, or `undefined` when its message already says. */
export const adviceFor = ({ kind }: AudioError): string | undefined => ADVICE[kind];
