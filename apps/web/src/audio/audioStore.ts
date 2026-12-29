import type { AudioError, AudioOutputDevice, LoopbackEstimate, ProbeInfo } from '@mc-dj/audio';
import type { Result } from '@mc-dj/core';
import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { Answers, HeardAt, ListeningTestId } from './listeningTests';
import { SYSTEM_DEFAULT } from './outputs';

/** Everything learned about one output since it was opened. */
export interface RoutingResult {
  readonly device: AudioOutputDevice;
  /** What the browser said at the moment the output opened. */
  readonly info: ProbeInfo;
  /** The latest reading taken while a tone played, or `null` before there is one. */
  readonly measuredOutputLatencyMs: number | null;
  /** The tests whose sound has been played at least once. */
  readonly played: readonly ListeningTestId[];
  readonly answers: Answers;
}

/** A failure to open or play through an output, kept with the output so it can be retried. */
export interface OutputFailure {
  readonly device: AudioOutputDevice;
  readonly error: AudioError;
}

/** One press of "Run measurement". */
export interface LoopbackRun {
  /** Counts up from 1. */
  readonly number: number;
  readonly output: AudioOutputDevice;
  readonly result: Result<LoopbackEstimate, AudioError>;
}

/** What the two audio screens share, and keep while the person looks at other screens. */
export interface AudioState {
  readonly routing: RoutingResult | null;
  readonly failure: OutputFailure | null;
  readonly notes: string;
  readonly runs: readonly LoopbackRun[];
  /** Records a newly opened output. Answers survive if it is the same output as before. */
  readonly outputOpened: (device: AudioOutputDevice, info: ProbeInfo) => void;
  /** Records a failure. Results for a different output are dropped, as they no longer apply. */
  readonly outputFailed: (device: AudioOutputDevice, error: AudioError) => void;
  readonly outputLatencyRead: (milliseconds: number) => void;
  readonly testPlayed: (id: ListeningTestId) => void;
  readonly answer: (id: ListeningTestId, heardAt: HeardAt) => void;
  /** Forgets every answer, keeping the output. */
  readonly clearAnswers: () => void;
  readonly setNotes: (notes: string) => void;
  readonly addRun: (output: AudioOutputDevice, result: LoopbackRun['result']) => void;
}

/** The output a latency measurement plays through: the one tested for routing, else the default. */
export const measurementOutput = ({ routing }: Pick<AudioState, 'routing'>): AudioOutputDevice =>
  routing?.device ?? SYSTEM_DEFAULT;

const isSameDevice = (a: AudioOutputDevice, b: AudioOutputDevice): boolean =>
  a.id === b.id && a.label === b.label;

/** Creates an independent, empty store. Tests use this so they never share state. */
export const createAudioStore = () =>
  createStore<AudioState>()((set) => {
    /** Changes the current result, or does nothing when no output has been opened. */
    const updateRouting = (change: (routing: RoutingResult) => Partial<RoutingResult>) =>
      set(({ routing }) => (routing ? { routing: { ...routing, ...change(routing) } } : {}));

    return {
      routing: null,
      failure: null,
      notes: '',
      runs: [],
      outputOpened: (device, info) =>
        set(({ routing }) => {
          const unchanged =
            routing !== null &&
            isSameDevice(routing.device, device) &&
            routing.info.activeChannelCount === info.activeChannelCount;
          return {
            failure: null,
            routing: unchanged
              ? { ...routing, info }
              : {
                  device,
                  info,
                  measuredOutputLatencyMs: info.outputLatencyMs,
                  played: [],
                  answers: {},
                },
          };
        }),
      outputFailed: (device, error) =>
        set(({ routing }) => ({
          failure: { device, error },
          routing: routing && isSameDevice(routing.device, device) ? routing : null,
        })),
      outputLatencyRead: (measuredOutputLatencyMs) =>
        updateRouting(() => ({ measuredOutputLatencyMs })),
      testPlayed: (id) =>
        updateRouting(({ played }) => (played.includes(id) ? {} : { played: [...played, id] })),
      answer: (id, heardAt) =>
        updateRouting(({ answers }) => ({ answers: { ...answers, [id]: heardAt } })),
      clearAnswers: () => updateRouting(() => ({ answers: {}, played: [] })),
      setNotes: (notes) => set({ notes }),
      addRun: (output, result) =>
        set(({ runs }) => ({ runs: [...runs, { number: runs.length + 1, output, result }] })),
    };
  });

export type AudioStore = ReturnType<typeof createAudioStore>;

/** Supplies the audio store. Defaults to the app's own; tests provide a fresh one. */
export const AudioStoreContext = createContext<AudioStore>(createAudioStore());

/** Reads from the audio store and re-renders when the selected value changes. */
export const useAudioStore = <T>(selector: (state: AudioState) => T): T =>
  useStore(useContext(AudioStoreContext), selector);
