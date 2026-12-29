import type { AudioError, AudioOutputDevice, AudioOutputList } from '@mc-dj/audio';
import type { Result } from '@mc-dj/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useServices } from '../services';
import { looksLikeController, preferredOutput, toOutputOptions } from './outputs';

/** The list of outputs, which one is selected, and the ways to change either. */
export interface AudioOutputs {
  readonly loading: boolean;
  readonly options: readonly AudioOutputDevice[];
  readonly selected: AudioOutputDevice | undefined;
  readonly select: (id: string) => void;
  /** True when the browser is withholding names, or listing nothing at all. */
  readonly namesHidden: boolean;
  /** True when the person was asked for microphone access and it was not given. */
  readonly unlockRefused: boolean;
  readonly controllerFound: boolean;
  readonly error: AudioError | undefined;
  readonly refresh: () => Promise<void>;
  /** Asks for the permission that reveals names, then lists the outputs again. */
  readonly showNames: () => Promise<void>;
}

/**
 * Lists audio outputs and tracks the selection.
 *
 * @param previousId - The output tested earlier, selected again if it is still there.
 */
export const useAudioOutputs = (previousId: string | undefined): AudioOutputs => {
  const { listAudioOutputs, unlockDeviceLabels } = useServices();
  const [list, setList] = useState<Result<AudioOutputList, AudioError>>();
  const [chosenId, setChosenId] = useState(previousId);
  const [unlockRefused, setUnlockRefused] = useState(false);

  const refresh = useCallback(async () => {
    setList(await listAudioOutputs());
  }, [listAudioOutputs]);

  useEffect(() => {
    let current = true;
    void listAudioOutputs().then((result) => {
      if (current) setList(result);
    });
    return () => {
      current = false;
    };
  }, [listAudioOutputs]);

  const showNames = async (): Promise<void> => {
    const granted = await unlockDeviceLabels();
    setUnlockRefused(!granted);
    // Forget a choice made blind, so that the controller can be preselected by name.
    if (granted) setChosenId(undefined);
    await refresh();
  };

  const options = useMemo(() => toOutputOptions(list?.ok ? list.value.devices : []), [list]);

  return {
    loading: list === undefined,
    options,
    selected: options.find(({ id }) => id === chosenId) ?? preferredOutput(options),
    select: setChosenId,
    namesHidden: list?.ok === true && (list.value.labelsHidden || list.value.devices.length === 0),
    unlockRefused,
    controllerFound: options.some(({ label }) => looksLikeController(label)),
    error: list?.ok === false ? list.error : undefined,
    refresh,
    showNames,
  };
};
