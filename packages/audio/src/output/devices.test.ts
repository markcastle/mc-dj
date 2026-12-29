import { describe, expect, it } from 'vitest';
import { listAudioOutputs, type MediaDeviceLike } from './devices';

const listing = (...devices: MediaDeviceLike[]) => listAudioOutputs(() => Promise.resolve(devices));

describe('listAudioOutputs', () => {
  it('keeps only outputs', async () => {
    const result = await listing(
      { deviceId: 'mic', kind: 'audioinput', label: '' },
      { deviceId: 'dj', kind: 'audiooutput', label: 'DJControl' },
    );
    expect(result).toEqual({
      ok: true,
      value: { devices: [{ id: 'dj', label: 'DJControl' }], labelsHidden: false },
    });
  });

  it('says so when labels are withheld', async () => {
    const result = await listing({ deviceId: '', kind: 'audiooutput', label: '' });
    expect(result).toMatchObject({ ok: true, value: { labelsHidden: true } });
  });

  it('reports a browser that cannot list devices', async () => {
    expect(await listAudioOutputs(undefined)).toMatchObject({
      ok: false,
      error: { kind: 'deviceListUnsupported' },
    });
  });

  it('reports a failed listing', async () => {
    expect(await listAudioOutputs(() => Promise.reject(new Error('boom')))).toMatchObject({
      ok: false,
      error: { kind: 'deviceListFailed' },
    });
  });
});
