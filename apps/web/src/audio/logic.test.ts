import { describe, expect, it } from 'vitest';
import { adviceFor } from './describeAudioError';
import { formatMs, formatPercent } from './format';
import { buildListeningTests } from './listeningTests';
import { looksLikeController, preferredOutput, toOutputOptions } from './outputs';
import { audioError, testDevices } from './testRoutingProbe';

describe('buildListeningTests', () => {
  const labels = (count: number) => buildListeningTests(count).map(({ label }) => label);

  it('offers only what the output can play', () => {
    expect(labels(1)).toEqual(['Channel 1']);
    expect(labels(2)).toEqual(['Channel 1', 'Channel 2', 'Master pair (1-2)']);
    expect(labels(3)).not.toContain('Cue pair (3-4)');
    expect(labels(4).slice(-2)).toEqual(['Master pair (1-2)', 'Cue pair (3-4)']);
    expect(labels(6)).toHaveLength(8);
  });

  it('numbers channels from one but plays them from zero, and names the pitches', () => {
    const tests = buildListeningTests(4);
    expect(tests[2]).toEqual({
      id: 'channel-3',
      label: 'Channel 3',
      pitch: '659 Hz',
      sound: { type: 'channel', channelIndex: 2 },
    });
    expect(tests[5]?.pitch).toBe('659 and 880 Hz');
  });
});

describe('outputs', () => {
  it.each(['DJControl Inpulse 200 MK2', 'Speakers (Hercules)', 'INPULSE'])(
    'recognises %s',
    (label) => expect(looksLikeController(label)).toBe(true),
  );

  it('prefers the controller itself to a "default" alias of it', () => {
    const alias = { id: 'default', label: 'Default - DJControl Inpulse 200 MK2' };
    expect(preferredOutput([alias, ...testDevices.slice(1)])?.id).toBe('inpulse');
    expect(preferredOutput([alias])?.id).toBe('default');
  });

  it('falls back to the first output', () => {
    expect(preferredOutput(testDevices.slice(0, 2))?.id).toBe('default');
    expect(preferredOutput([])).toBeUndefined();
  });

  it('always offers the system default, and never a blank or repeated entry', () => {
    const systemDefault = { id: '', label: 'System default output' };
    expect(toOutputOptions([])).toEqual([systemDefault]);
    expect(toOutputOptions([{ id: '', label: '' }])).toEqual([systemDefault]);
    expect(toOutputOptions([{ id: 'x', label: '' }])).toEqual([
      systemDefault,
      { id: 'x', label: 'Output 1 (name hidden)' },
    ]);
    expect(toOutputOptions(testDevices)).toEqual(testDevices);
  });
});

it('formats durations and shares', () => {
  expect(formatMs(12.345)).toBe('12.3 ms');
  expect(formatPercent(0.876)).toBe('88%');
});

it('gives advice only where the message needs it', () => {
  expect(adviceFor(audioError('outputFailed'))).toMatch(/USB cable/);
  expect(adviceFor(audioError('sinkIdUnsupported'))).toBeUndefined();
});
