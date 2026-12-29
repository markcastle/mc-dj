import type { MidiDevice } from '@mc-dj/midi';
import { useId } from 'react';
import { Button, StatusBadge } from '../../ui';
import { useMidiSession, useMidiState } from '../session/useMidiSession';
import { connectionText } from './connectionText';
import { fieldClass } from './TextField';

interface DevicePickerProps {
  readonly devices: readonly MidiDevice[];
  readonly selected: MidiDevice;
  readonly onSelect: (id: string) => void;
}

function DevicePicker({ devices, selected, onSelect }: DevicePickerProps) {
  const id = useId();
  const isListed = devices.some((device) => device.id === selected.id);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        Device to test
      </label>
      <select
        id={id}
        value={selected.id}
        onChange={(event) => onSelect(event.target.value)}
        className={`${fieldClass} mt-1`}
      >
        {!isListed && <option value={selected.id}>{selected.name} (unplugged)</option>}
        {devices.map((device) => (
          <option key={device.id} value={device.id}>
            {device.name}
          </option>
        ))}
      </select>
      <p className="mt-1 text-xs text-muted">Changing device clears the results.</p>
    </div>
  );
}

/** The shared MIDI connection. Shown on every MIDI screen, so any of them can start it. */
export function ConnectionCard() {
  const session = useMidiSession();
  const connection = useMidiState((state) => state.connection);
  const devices = useMidiState((state) => state.devices);
  const selected = useMidiState((state) => state.selected);
  const present = useMidiState((state) => state.present);
  const startupProblem = useMidiState((state) => state.startupProblem);
  const text = connectionText({ connection, selected, present });

  const { namePattern } = session.compiled.profile.match;
  const isOtherModel = selected !== null && !new RegExp(namePattern).test(selected.name);
  const hasChoice = selected !== null && (devices.length > 1 || (!present && devices.length > 0));

  return (
    <section
      aria-label="MIDI connection"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-xl border border-line bg-panel p-6"
    >
      <div className="min-w-64 flex-1 space-y-1">
        <div role="status">
          <p className="flex flex-wrap items-center gap-3">
            <span className="text-lg font-semibold">{text.title}</span>
            <StatusBadge status={text.status} label={text.badge} />
          </p>
          <p className="mt-1 max-w-prose text-sm text-muted">{text.advice}</p>
        </div>
        {isOtherModel && (
          <p className="max-w-prose text-sm text-warn">
            This does not look like an Inpulse 200. Its messages are still compared with the Inpulse
            200 profile.
          </p>
        )}
        {startupProblem !== null && (
          <p className="max-w-prose text-sm text-warn">
            The controller could not be asked for its knob positions. {startupProblem}
          </p>
        )}
      </div>
      {hasChoice && (
        <DevicePicker devices={devices} selected={selected} onSelect={(id) => session.select(id)} />
      )}
      {connection.phase !== 'connected' && (
        <Button
          variant="primary"
          disabled={connection.phase === 'connecting'}
          onClick={() => void session.connect()}
        >
          {connection.phase === 'failed' ? 'Try again' : 'Connect MIDI'}
        </Button>
      )}
    </section>
  );
}
