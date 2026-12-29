import { useState } from 'react';
import { useServices } from '../services';
import { measurementOutput, useAudioStore } from './audioStore';

/** Runs loopback measurements one at a time and keeps every result. */
export const useLoopback = () => {
  const { measureLoopback } = useServices();
  const output = useAudioStore(measurementOutput);
  const addRun = useAudioStore((state) => state.addRun);
  const [running, setRunning] = useState(false);

  const run = async (): Promise<void> => {
    setRunning(true);
    addRun(output, await measureLoopback({ outputId: output.id }));
    setRunning(false);
  };

  return { output, running, run };
};
