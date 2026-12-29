import type { AudioOutputDevice } from '@mc-dj/audio';
import { useId, useState } from 'react';
import { Button, Card, StatusBadge } from '../ui';
import { AudioErrorNotice, Notice } from './Notice';
import { looksLikeController } from './outputs';
import type { AudioOutputs } from './useAudioOutputs';
import type { RoutingProbeControls } from './useRoutingProbe';

interface OutputOptionProps {
  readonly option: AudioOutputDevice;
  readonly groupName: string;
  readonly checked: boolean;
  readonly onSelect: (id: string) => void;
}

function OutputOption({ option, groupName, checked, onSelect }: OutputOptionProps) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-2 text-sm transition-colors hover:border-muted has-checked:border-accent has-checked:bg-accent/10">
      <input
        type="radio"
        name={groupName}
        checked={checked}
        onChange={() => onSelect(option.id)}
        className="size-4 shrink-0 accent-accent"
      />
      <span className="min-w-0 flex-1 break-words">{option.label}</span>
      {looksLikeController(option.label) && (
        <span className="shrink-0 text-xs text-muted">Looks like your controller</span>
      )}
    </label>
  );
}

function HiddenNames({ outputs }: { readonly outputs: AudioOutputs }) {
  const [asking, setAsking] = useState(false);
  const ask = async () => {
    setAsking(true);
    await outputs.showNames();
    setAsking(false);
  };
  return (
    <Notice
      tone="info"
      title="The browser is hiding the names of your outputs"
      action={
        <Button disabled={asking} onClick={() => void ask()}>
          Show device names
        </Button>
      }
    >
      <p>
        Browsers reveal the names only after you allow the microphone, because a list of devices
        could be used to recognise you. The microphone is switched off again at once and nothing is
        recorded.
      </p>
      {outputs.unlockRefused && (
        <p role="alert" className="mt-2 text-warn">
          Microphone access was not given, so the names stay hidden. You can allow it using the icon
          beside the address, or carry on with the system default output.
        </p>
      )}
    </Notice>
  );
}

export interface OutputPickerProps {
  readonly outputs: AudioOutputs;
  readonly phase: RoutingProbeControls['phase'];
  /** The output that is open now, if any. */
  readonly openDevice: AudioOutputDevice | undefined;
  readonly onOpen: (device: AudioOutputDevice) => void;
}

/** Step 1: choose where to play, and open it. */
export function OutputPicker({ outputs, phase, openDevice, onOpen }: OutputPickerProps) {
  const groupName = useId();
  const { options, selected } = outputs;
  return (
    <Card
      title="1. Choose the output"
      description="Plug your speakers and headphones into the controller, then pick the controller here."
    >
      <div className="space-y-4">
        {outputs.error && <AudioErrorNotice error={outputs.error} />}
        {outputs.namesHidden && <HiddenNames outputs={outputs} />}
        {!outputs.loading && !outputs.error && !outputs.namesHidden && !outputs.controllerFound && (
          <Notice tone="warning" title="No output here looks like the controller">
            Check the USB cable, then refresh the list. It may also be listed under a general name
            such as &quot;USB Audio&quot;.
          </Notice>
        )}
        <div role="radiogroup" aria-label="Audio output" className="grid gap-2 lg:grid-cols-2">
          {options.map((option) => (
            <OutputOption
              key={option.id}
              option={option}
              groupName={groupName}
              checked={option.id === selected?.id}
              onSelect={outputs.select}
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            disabled={outputs.loading || !selected || phase === 'opening'}
            onClick={() => selected && onOpen(selected)}
          >
            Open output
          </Button>
          <Button onClick={() => void outputs.refresh()}>Refresh list</Button>
          {phase === 'opening' && <StatusBadge status="running" label="Opening" />}
          {openDevice && <StatusBadge status="pass" label={`Open: ${openDevice.label}`} />}
        </div>
      </div>
    </Card>
  );
}
