import type { MidiDevice, MidiError } from '@mc-dj/midi';
import type { Status } from '../../ui';
import type { MidiSessionState } from '../session/MidiSession';

/** What to tell the person about the connection, and what they can do next. */
export interface ConnectionText {
  readonly status: Status;
  /** Replaces the badge's default word. */
  readonly badge: string;
  readonly title: string;
  readonly advice: string;
}

/** The names browsers give a refusal. `denied` also covers a MIDI service that will not start. */
const isRefusal = ({ kind, cause }: MidiError): boolean =>
  kind === 'denied' &&
  typeof cause === 'object' &&
  cause !== null &&
  'name' in cause &&
  (cause.name === 'NotAllowedError' || cause.name === 'SecurityError');

const describeFailure = (error: MidiError): ConnectionText => {
  const failed = { status: 'fail', badge: 'Not connected' } as const;
  if (isRefusal(error)) {
    return {
      ...failed,
      title: 'MIDI access was not allowed',
      advice:
        'Open the site settings from the icon at the left of the address bar, allow MIDI devices, then try again.',
    };
  }
  const title =
    error.kind === 'unsupported' ? 'This browser cannot use MIDI' : 'MIDI could not be opened';
  return { ...failed, title, advice: error.message };
};

const describeDevice = (device: MidiDevice, present: boolean): ConnectionText => {
  const title = device.manufacturer ? `${device.name} by ${device.manufacturer}` : device.name;
  if (!present) {
    const advice = 'Your results are kept. Plug it back in to carry on.';
    return { status: 'warn', badge: 'Unplugged', title, advice };
  }
  const sends = device.hasInput ? 'It can send control movements' : 'It cannot send movements';
  const lights = device.hasOutput
    ? 'can receive messages for its lights'
    : 'cannot receive messages, so its lights cannot be tested';
  return { status: 'pass', badge: 'Connected', title, advice: `${sends} and ${lights}.` };
};

/** Turns the state of the connection into plain English. */
export const connectionText = ({
  connection,
  selected,
  present,
}: Pick<MidiSessionState, 'connection' | 'selected' | 'present'>): ConnectionText => {
  switch (connection.phase) {
    case 'idle':
      return {
        status: 'unknown',
        badge: 'Not connected',
        title: 'Connect your controller to start',
        advice:
          'Plug it in by USB, close any other DJ software, then press Connect MIDI. Choose Allow if the browser asks.',
      };
    case 'connecting':
      return {
        status: 'running',
        badge: 'Connecting',
        title: 'Waiting for the browser',
        advice: 'If it asks to use your MIDI devices, choose Allow.',
      };
    case 'failed':
      return describeFailure(connection.error);
    case 'connected':
      return selected
        ? describeDevice(selected, present)
        : {
            status: 'warn',
            badge: 'No device',
            title: 'MIDI is ready, but no device was found',
            advice:
              'Plug in your controller and it will appear here by itself. If it does not, try another USB port or cable, and close other DJ software.',
          };
  }
};
