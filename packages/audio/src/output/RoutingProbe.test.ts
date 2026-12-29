import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { RoutingProbe } from './RoutingProbe';
import { START_TIMEOUT_MS } from './startContext';
import { FakeAudioContext } from './testing/fakeAudioContext';
import { TONE_LEVEL, toneFrequency } from './toneVoice';
import type { AudioContextFactory } from './webAudio';

const never = () => new Promise<void>(() => undefined);

const setup = (context = new FakeAudioContext(), sinkIdSupported = true) => {
  const create = vi.fn<AudioContextFactory['create']>(({ sinkId = '' }) => {
    context.sinkId = sinkId;
    return context;
  });
  /** The start timeout never fires unless a test replaces this; fades finish at once. */
  const wait = vi.fn((ms: number) => (ms === START_TIMEOUT_MS ? never() : Promise.resolve()));
  return {
    context,
    create,
    wait,
    probe: new RoutingProbe({ contexts: { sinkIdSupported, create }, wait }),
  };
};

const opened = async (channels = 4) => {
  const kit = setup(new FakeAudioContext(channels));
  expect((await kit.probe.open()).ok).toBe(true);
  return kit;
};

describe('RoutingProbe.open', () => {
  it('opens every channel discretely and reports what it found', async () => {
    const { probe, context, create } = setup();
    context.outputLatency = 0.025;

    expect(await probe.open('dj')).toEqual({
      ok: true,
      value: {
        sampleRate: 48000,
        maxChannelCount: 4,
        activeChannelCount: 4,
        baseLatencyMs: 10,
        outputLatencyMs: 25,
        strategy: 'quad',
        sinkIdSupported: true,
      },
    });
    expect(create).toHaveBeenCalledWith({ sinkId: 'dj' });
    expect(context.destination).toMatchObject({
      channelCount: 4,
      channelCountMode: 'explicit',
      channelInterpretation: 'discrete',
    });
    expect(context.mergers[0]?.inputs).toBe(4);
    expect(context.mergers[0]?.node.connections).toEqual([
      { to: context.destination, output: 0, input: 0 },
    ]);
  });

  it('never asks for more merger inputs than Web Audio guarantees', async () => {
    const { probe } = setup(new FakeAudioContext(64));
    expect(await probe.open()).toMatchObject({
      value: { maxChannelCount: 64, activeChannelCount: 32 },
    });
  });

  it.each([undefined, '', 'default'])(
    'uses the default output for %j, even without sinkId support',
    async (sinkId) => {
      const { probe, create } = setup(new FakeAudioContext(2), false);
      expect(await probe.open(sinkId)).toMatchObject({
        value: { strategy: 'splitMono', sinkIdSupported: false },
      });
      expect(create).toHaveBeenCalledWith({});
    },
  );

  it('fails with a typed error when it cannot choose an output', async () => {
    const { probe, create } = setup(new FakeAudioContext(), false);
    expect(await probe.open('dj')).toMatchObject({ error: { kind: 'sinkIdUnsupported' } });
    expect(create).not.toHaveBeenCalled();
  });

  it('reports a context that cannot be created', async () => {
    const { probe, create } = setup();
    create.mockImplementation(() => {
      throw new Error('boom');
    });
    expect(await probe.open()).toMatchObject({ error: { kind: 'contextFailed' } });
  });

  it('closes the context when there are no channels', async () => {
    const { probe, context } = setup(new FakeAudioContext(0));
    expect(await probe.open()).toMatchObject({ error: { kind: 'contextFailed' } });
    expect(context.state).toBe('closed');
  });

  it('closes the context when the channels cannot be configured', async () => {
    const { probe, context } = setup();
    context.createChannelMerger = () => {
      throw new Error('boom');
    };
    expect(await probe.open()).toMatchObject({ error: { kind: 'contextFailed' } });
    expect(context.state).toBe('closed');
  });

  it('reports a device error, a refusal, a stall and a false start, closing each time', async () => {
    const deviceError = setup();
    deviceError.context.onResume = () => {
      deviceError.context.emitError();
      return never();
    };
    expect(await deviceError.probe.open()).toMatchObject({ error: { kind: 'outputFailed' } });

    const refused = setup();
    refused.context.onResume = () => Promise.reject(new Error('no'));
    expect(await refused.probe.open()).toMatchObject({ error: { kind: 'outputFailed' } });

    const stalled = setup();
    stalled.context.onResume = never;
    stalled.wait.mockImplementation(() => Promise.resolve());
    expect(await stalled.probe.open()).toMatchObject({ error: { kind: 'startTimeout' } });

    const falseStart = setup();
    falseStart.context.onResume = () => Promise.resolve();
    expect(await falseStart.probe.open()).toMatchObject({ error: { kind: 'outputFailed' } });

    for (const { context } of [deviceError, refused, stalled, falseStart]) {
      expect(context.state).toBe('closed');
    }
  });

  it('notices when the browser silently falls back to the default output', async () => {
    const { probe, context, wait } = setup();
    wait.mockImplementation((ms) => {
      if (ms === START_TIMEOUT_MS) return never();
      context.sinkId = '';
      return Promise.resolve();
    });
    expect(await probe.open('unplugged')).toMatchObject({ error: { kind: 'outputFailed' } });
    expect(context.state).toBe('closed');
  });

  it('closes the previous output when opened again', async () => {
    const { probe, context, create } = await opened();
    create.mockReturnValue(new FakeAudioContext(2));
    expect(await probe.open()).toMatchObject({ value: { maxChannelCount: 2 } });
    expect(context.state).toBe('closed');
  });

  it('gives up when closed while still starting', async () => {
    const { probe, context } = setup();
    let finishStarting = (): void => undefined;
    context.onResume = () =>
      new Promise((resolve) => {
        finishStarting = () => {
          context.state = 'running';
          resolve();
        };
      });
    const opening = probe.open();
    await vi.waitFor(() => expect(context.mergers).toHaveLength(1));
    await probe.close();
    finishStarting();
    expect(await opening).toMatchObject({ error: { kind: 'superseded' } });
    expect(context.state).toBe('closed');
  });

  it('lets only the last of two overlapping opens win', async () => {
    const { probe, create } = setup();
    const [first, second] = await Promise.all([probe.open(), probe.open()]);
    expect(first).toMatchObject({ error: { kind: 'superseded' } });
    expect(second.ok).toBe(true);
    expect(create).toHaveBeenCalledTimes(1);
  });
});

describe('RoutingProbe tones', () => {
  it('gives each channel its own pitch on only its own output', async () => {
    const { probe, context } = await opened();
    for (const channel of [0, 1, 2, 3]) {
      expect(probe.playTone(channel).ok).toBe(true);
      context.currentTime += 1;
      expect(context.audibleChannels(context.currentTime)).toEqual([channel]);
    }
    expect(context.oscillators.map(({ frequency }) => frequency.value)).toEqual([
      440, 554.37, 659.25, 880,
    ]);
  });

  it.each([
    ['master', [0, 1]],
    ['cue', [2, 3]],
  ] as const)('plays the %s pair together', async (pair, channels) => {
    const { probe, context } = await opened();
    expect(probe.playPair(pair).ok).toBe(true);
    expect(context.audibleChannels(2)).toEqual(channels);
  });

  it.each([-1, 4, 1.5, NaN])('rejects channel %d', async (channel) => {
    const { probe } = await opened();
    expect(probe.playTone(channel)).toMatchObject({ error: { kind: 'channelOutOfRange' } });
  });

  it('rejects the cue pair on a stereo output', async () => {
    const { probe } = await opened(2);
    expect(probe.playPair('cue')).toMatchObject({ error: { kind: 'channelOutOfRange' } });
  });

  it('says so when the output has stopped underneath it', async () => {
    const { probe, context } = await opened();
    context.state = 'suspended';
    expect(probe.playTone(0)).toMatchObject({ error: { kind: 'notRunning' } });
  });

  it('refuses to play when the chosen output was unplugged and replaced', async () => {
    const { probe, context } = setup();
    await probe.open('dj');
    expect(probe.playTone(0).ok).toBe(true);
    context.sinkId = '';
    expect(probe.playTone(1)).toMatchObject({ error: { kind: 'outputFailed' } });
  });

  it('frees the nodes when a tone has ended', async () => {
    const { probe, context } = await opened();
    probe.playTone(0);
    probe.stop();
    context.oscillators[0]?.end();
    expect(context.oscillators[0]?.connections).toEqual([]);
    expect(context.gains[0]?.connections).toEqual([]);
  });

  it('never clicks or overlaps, however quickly tones are switched', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: -1, max: 3 }), fc.integer({ min: 0, max: 40 })), {
          minLength: 1,
          maxLength: 6,
        }),
        async (steps) => {
          const { probe, context } = await opened();
          const step = 0.0005;
          const last: number[] = [];
          for (const [channel, waitMs] of steps) {
            if (channel < 0) probe.stop();
            else probe.playTone(channel);
            for (let tick = 0; tick < (waitMs / 1000 + step) / step; tick++) {
              context.currentTime += step;
              expect(context.audibleChannels(context.currentTime).length).toBeLessThanOrEqual(1);
              context.gains.forEach(({ gain }, index) => {
                const level = gain.at(context.currentTime);
                // A 5 ms half-ramp is the steepest legitimate slope; a click would jump at once.
                expect(Math.abs(level - (last[index] ?? 0))).toBeLessThan(TONE_LEVEL / 5);
                last[index] = level;
              });
            }
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});

describe('RoutingProbe lifecycle', () => {
  it('needs an open output for tones and latency', () => {
    const { probe } = setup();
    expect(probe.playTone(0)).toMatchObject({ error: { kind: 'notOpen' } });
    expect(probe.latency()).toMatchObject({ error: { kind: 'notOpen' } });
  });

  it('reports output latency as unknown until the browser has measured it', async () => {
    const { probe, context } = await opened();
    context.outputLatency = 0;
    expect(probe.latency()).toEqual({
      ok: true,
      value: { baseLatencyMs: 10, outputLatencyMs: null },
    });
    context.outputLatency = 0.03;
    expect(probe.latency()).toMatchObject({ value: { outputLatencyMs: 30 } });
  });

  it('can be stopped and closed repeatedly, before and after opening', async () => {
    const { probe, context } = setup();
    probe.stop();
    await probe.close();
    await probe.open();
    probe.stop();
    await probe.close();
    await probe.close();
    probe.stop();
    expect(context.closeCount).toBe(1);
  });

  it('lets a tone fade before closing', async () => {
    const { probe, context, wait } = await opened();
    probe.playTone(0);
    context.currentTime += 1;
    wait.mockImplementation(() => {
      expect(context.state).toBe('running');
      return Promise.resolve();
    });
    await probe.close();
    expect(wait).toHaveBeenLastCalledWith(25);
    expect(context.state).toBe('closed');
  });

  it('tolerates a context that is already closed', async () => {
    const { probe, context } = await opened();
    context.state = 'closed';
    await expect(probe.close()).resolves.toBeUndefined();
  });
});

describe('toneFrequency', () => {
  it('repeats an octave up and wraps after three octaves', () => {
    expect(toneFrequency(4)).toBe(880);
    expect(toneFrequency(8)).toBe(1760);
    expect(toneFrequency(12)).toBe(440);
  });
});
