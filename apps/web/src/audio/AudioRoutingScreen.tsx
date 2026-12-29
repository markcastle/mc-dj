import type { AudioOutputDevice } from '@mc-dj/audio';
import { useMemo } from 'react';
import { useReportSection } from '../report';
import { Button, PageHeader } from '../ui';
import { useAudioStore } from './audioStore';
import { ListeningTests } from './ListeningTests';
import { AudioErrorNotice, Notice } from './Notice';
import { OutputPicker } from './OutputPicker';
import { ProbeFacts } from './ProbeFacts';
import { toRoutingReport } from './routingReport';
import { RoutingVerdictCard } from './RoutingVerdictCard';
import { SetupNotes } from './SetupNotes';
import { useAudioOutputs } from './useAudioOutputs';
import { useRoutingProbe } from './useRoutingProbe';

/** The registry id of this screen, and the key of its section in the report. */
export const AUDIO_ROUTING_ID = 'audio';

/** Leads the person through finding out, by ear, whether master and cue are independent. */
export function AudioRoutingScreen() {
  const routing = useAudioStore((state) => state.routing);
  const failure = useAudioStore((state) => state.failure);
  const notes = useAudioStore((state) => state.notes);
  const answer = useAudioStore((state) => state.answer);
  const clearAnswers = useAudioStore((state) => state.clearAnswers);
  const outputs = useAudioOutputs(routing?.device.id);
  const { phase, playing, open, toggle } = useRoutingProbe();

  const section = useMemo(
    () => toRoutingReport({ routing, failure, notes }),
    [routing, failure, notes],
  );
  useReportSection(AUDIO_ROUTING_ID, section);

  const openButton = (label: string, device: AudioOutputDevice) => (
    <Button disabled={phase === 'opening'} onClick={() => void open(device)}>
      {label}
    </Button>
  );
  const failureNotice = failure && phase !== 'opening' && (
    <AudioErrorNotice error={failure.error} action={openButton('Try again', failure.device)} />
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audio routing"
        summary="Finds out whether the speakers and the headphones can play different sounds at the same time. You will need both connected to the controller."
      />
      <OutputPicker
        outputs={outputs}
        phase={phase}
        openDevice={phase === 'open' ? routing?.device : undefined}
        onOpen={(device) => void open(device)}
      />
      {!routing && failureNotice}
      {routing && (
        <>
          <ProbeFacts routing={routing} />
          <ListeningTests
            routing={routing}
            playing={playing}
            canPlay={phase === 'open'}
            problem={
              failureNotice ??
              (phase === 'closed' && (
                <Notice
                  tone="info"
                  title={`"${routing.device.label}" is closed`}
                  action={openButton('Open it again', routing.device)}
                >
                  It closes when you leave this screen. Your answers have been kept.
                </Notice>
              ))
            }
            onToggle={toggle}
            onAnswer={answer}
            onClear={clearAnswers}
          />
          <RoutingVerdictCard routing={routing} />
        </>
      )}
      <SetupNotes />
    </div>
  );
}
