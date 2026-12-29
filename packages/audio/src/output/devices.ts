import { appError, err, ok, type Result } from '@mc-dj/core';
import { fromThrown, type AudioError } from '../errors';

/** The fields of `MediaDeviceInfo` that matter for choosing an output. */
export interface MediaDeviceLike {
  readonly deviceId: string;
  readonly kind: string;
  readonly label: string;
}

/** One place sound can go. Pass `id` to `RoutingProbe.open`. */
export interface AudioOutputDevice {
  readonly id: string;
  /** Empty while the browser is withholding labels. See {@link AudioOutputList.labelsHidden}. */
  readonly label: string;
}

/** The outputs the browser admits to. */
export interface AudioOutputList {
  readonly devices: readonly AudioOutputDevice[];
  /**
   * True when at least one label came back blank. Browsers do this until the user grants
   * a media permission, and may also leave devices out, so treat the list as incomplete
   * and offer to ask for permission.
   */
  readonly labelsHidden: boolean;
}

/**
 * Lists audio outputs.
 *
 * Pass `undefined` when the browser has no `navigator.mediaDevices`, which is the case on
 * pages not served over HTTPS or localhost.
 */
export const listAudioOutputs = async (
  enumerateDevices: (() => Promise<readonly MediaDeviceLike[]>) | undefined,
): Promise<Result<AudioOutputList, AudioError>> => {
  if (enumerateDevices === undefined) {
    return err(
      appError(
        'deviceListUnsupported',
        'This browser cannot list audio devices. Check that the page is served over HTTPS or localhost.',
      ),
    );
  }
  try {
    const devices = (await enumerateDevices())
      .filter((device) => device.kind === 'audiooutput')
      .map(({ deviceId, label }) => ({ id: deviceId, label }));
    return ok({ devices, labelsHidden: devices.some((device) => device.label === '') });
  } catch (thrown) {
    return err(fromThrown(thrown, 'deviceListFailed', 'Could not list audio outputs'));
  }
};
