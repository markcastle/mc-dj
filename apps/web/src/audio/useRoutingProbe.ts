import type { AudioOutputDevice, RoutingProbe } from '@mc-dj/audio';
import { useEffect, useRef, useState } from 'react';
import { useServices } from '../services';
import { useAudioStore } from './audioStore';
import type { ListeningTest, ListeningTestId } from './listeningTests';

/** How often to read the output latency while a tone plays. */
export const LATENCY_POLL_MS = 250;

/** The live connection to one audio output. What it finds goes into the audio store. */
export interface RoutingProbeControls {
  readonly phase: 'closed' | 'opening' | 'open';
  /** The test that is sounding now. */
  readonly playing: ListeningTestId | null;
  /** Opens an output, closing any other. Call it from a click. */
  readonly open: (device: AudioOutputDevice) => Promise<void>;
  /** Plays a test's sound, replacing any other, or stops it if it is already playing. */
  readonly toggle: (test: ListeningTest) => void;
}

/** Owns a routing probe for as long as the component is mounted, and closes it afterwards. */
export const useRoutingProbe = (): RoutingProbeControls => {
  const { createRoutingProbe } = useServices();
  const probeRef = useRef<RoutingProbe>(undefined);
  const [phase, setPhase] = useState<RoutingProbeControls['phase']>('closed');
  const [playing, setPlaying] = useState<ListeningTestId | null>(null);
  const device = useAudioStore((state) => state.routing?.device);
  const outputOpened = useAudioStore((state) => state.outputOpened);
  const outputFailed = useAudioStore((state) => state.outputFailed);
  const outputLatencyRead = useAudioStore((state) => state.outputLatencyRead);
  const testPlayed = useAudioStore((state) => state.testPlayed);

  useEffect(
    () => () => {
      void probeRef.current?.close();
      probeRef.current = undefined;
    },
    [],
  );

  useEffect(() => {
    if (playing === null) return undefined;
    const timer = setInterval(() => {
      const reading = probeRef.current?.latency();
      if (reading?.ok && reading.value.outputLatencyMs !== null) {
        outputLatencyRead(reading.value.outputLatencyMs);
      }
    }, LATENCY_POLL_MS);
    return () => clearInterval(timer);
  }, [playing, outputLatencyRead]);

  const open = async (target: AudioOutputDevice): Promise<void> => {
    probeRef.current ??= createRoutingProbe();
    setPlaying(null);
    setPhase('opening');
    const opened = await probeRef.current.open(target.id);
    if (opened.ok) {
      outputOpened(target, opened.value);
      setPhase('open');
    } else if (opened.error.kind !== 'superseded') {
      // "Superseded" means that the screen has gone or something newer is opening.
      outputFailed(target, opened.error);
      setPhase('closed');
    }
  };

  const toggle = ({ id, sound }: ListeningTest): void => {
    const probe = probeRef.current;
    if (!probe || !device) return;
    if (playing === id) {
      probe.stop();
      setPlaying(null);
      return;
    }
    const started =
      sound.type === 'pair' ? probe.playPair(sound.pair) : probe.playTone(sound.channelIndex);
    if (started.ok) {
      testPlayed(id);
      setPlaying(id);
      return;
    }
    // An earlier tone may still be sounding, possibly through the wrong output, so close it.
    void probe.close();
    outputFailed(device, started.error);
    setPlaying(null);
    setPhase('closed');
  };

  return { phase, playing, open, toggle };
};
