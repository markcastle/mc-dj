import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { AddressBook } from './controls/AddressBook';
import { describeEvent, describeRemaining, fullName, groupControls } from './controls/controlNames';
import { identify } from './identify';
import { parseRawMessage } from './leds/parseRawMessage';
import { delayStats } from './monitor/delayStats';
import { describeMessage } from './monitor/describeMessage';
import {
  DELAY_SAMPLE_LIMIT,
  MessageMonitor,
  RECORDING_LIMIT,
  TABLE_LIMIT,
} from './monitor/MessageMonitor';
import { draftProfile } from './profile';
import { chooseDevice } from './session/chooseDevice';
import { timeoutScheduler } from './session/scheduler';

const bytes = (...values: number[]) => Uint8Array.from(values);

describe('delayStats', () => {
  it('is null without samples', () => {
    expect(delayStats([])).toBeNull();
  });

  it('uses real samples for every figure', () => {
    const delays = Array.from({ length: 100 }, (_, index) => 100 - index);
    expect(delayStats(delays)).toEqual({ min: 1, median: 50, p95: 95, max: 100, samples: 100 });
    expect(delayStats([4])).toEqual({ min: 4, median: 4, p95: 4, max: 4, samples: 1 });
  });

  it('is always in order', async () => {
    const delays = fc.array(fc.double({ noNaN: true }), { minLength: 1 });
    await fc.assert(
      fc.property(delays, (values) => {
        const stats = delayStats(values);
        if (!stats) return false;
        const { min, median, p95, max } = stats;
        return min <= median && median <= p95 && p95 <= max;
      }),
    );
  });
});

describe('describeMessage', () => {
  it.each([
    [bytes(0x91, 7, 127), 'Note on', '2', 'profile 1', '0x07 (7)', '127'],
    [bytes(0x81, 7, 0), 'Note off', '2', 'profile 1', '0x07 (7)', '0'],
    [bytes(0xb0, 10, 64), 'Control change', '1', 'profile 0', '0x0A (10)', '64'],
    [bytes(0xe0, 0, 64), 'Pitch bend', '1', 'profile 0', '-', '8192'],
    [bytes(0xc2, 5), 'Other', '3', 'profile 2', '-', '5'],
    [bytes(0xf8), 'Other', '-', '', '-', '-'],
  ])('describes %s', (message, type, channel, channelHint, number, value) => {
    expect(describeMessage(message)).toEqual({ type, channel, channelHint, number, value });
  });
});

describe('identify', () => {
  it('names controls, the Shift layer and halves of a value', () => {
    expect(identify(draftProfile, bytes(0x81, 7, 0))).toEqual({
      kind: 'control',
      controlId: 'deckA.play',
      shift: false,
      half: false,
    });
    expect(identify(draftProfile, bytes(0x94, 7, 127))).toMatchObject({ shift: true });
    expect(identify(draftProfile, bytes(0xb1, 8, 1))).toMatchObject({ half: true });
  });

  it.each([[bytes()], [bytes(0x91, 7)], [bytes(0x91, 7, 200)], [bytes(0x9f, 1, 1)]])(
    'does not know %s',
    (message) => {
      expect(identify(draftProfile, message)).toEqual({ kind: 'unknown' });
    },
  );
});

describe('AddressBook', () => {
  it('gathers the values and the first few different messages of an address', () => {
    const book = new AddressBook(draftProfile);
    for (let value = 0; value < 20; value += 1) book.record(bytes(0xbf, 3, value));
    book.record(bytes(0xbf, 3, 0));
    expect(book.get('191:3')).toMatchObject({
      count: 21,
      minValue: 0,
      maxValue: 19,
      controlId: null,
    });
    expect(book.get('191:3')?.examples).toHaveLength(8);
  });

  it('joins press and release, and copes with odd messages', () => {
    const book = new AddressBook(draftProfile);
    book.record(bytes(0x91, 7, 127));
    book.record(bytes(0x81, 7, 0));
    book.record(bytes());
    book.record(bytes(0x90));
    book.record(bytes(0xf8));
    expect(book.list()).toMatchObject([
      { controlId: 'deckA.play', count: 2, examples: ['91 07 7F', '81 07 00'] },
      { status: 0x90, number: null },
      { status: 0xf8, number: null, minValue: null },
    ]);
  });
});

describe('control names', () => {
  it('reads well', () => {
    expect(fullName('deckA.headphoneCue')).toBe('Deck A: Headphone cue');
    expect(fullName('deckB.eqHigh')).toBe('Deck B: EQ high');
    expect(fullName('deckB.pad3')).toBe('Deck B: Pad 3');
    expect(fullName('crossfader')).toBe('Crossfader');
  });

  it('puts every control in exactly one group', () => {
    const { controls } = draftProfile.profile;
    const groups = groupControls(controls);
    expect(groups.map(({ title }) => title)).toEqual([
      'Deck A',
      'Deck B',
      'Mixer and browser',
      'Pads',
    ]);
    expect(groups.flatMap((group) => group.controls)).toHaveLength(controls.length);
    expect(groupControls([])).toEqual([]);
  });

  it('names a pad mode once while it needs both steps', () => {
    expect(describeRemaining(['hotCue press', 'hotCue release', 'roll release'])).toBe(
      'hot cue, roll release',
    );
    expect(describeRemaining(['press', 'release'])).toBe('press, release');
  });

  const base = { controlId: 'x', shift: false, timeMs: 0 };
  it.each([
    [{ ...base, kind: 'button', pressed: true } as const, 'pressed'],
    [{ ...base, kind: 'button', pressed: false, shift: true } as const, 'released, with Shift'],
    [
      { ...base, kind: 'pad', mode: 'hotCue', index: 0, pressed: true } as const,
      'pressed in hot cue mode',
    ],
    [
      { ...base, kind: 'pad', mode: 'fx', index: 0, pressed: false } as const,
      'released in fx mode',
    ],
    [{ ...base, kind: 'touch', touched: true } as const, 'touched'],
    [{ ...base, kind: 'touch', touched: false } as const, 'let go'],
    [{ ...base, kind: 'absolute', value: 0.5 } as const, 'at 50%'],
    [{ ...base, kind: 'relative', ticks: 1 } as const, 'moved +1'],
    [{ ...base, kind: 'jog', surface: 'top', ticks: -2 } as const, 'moved -2'],
  ])('describes event %#', (event, text) => {
    expect(describeEvent(event)).toBe(text);
  });
});

describe('parseRawMessage', () => {
  it('accepts hex in either case', () => {
    expect(parseRawMessage(['9a', ' 7F', '0'])).toEqual({ ok: true, value: bytes(0x9a, 0x7f, 0) });
  });

  it.each([
    [['', '00', '00'], 'notHex'],
    [['96', 'GG', '00'], 'notHex'],
    [['96', '00', '-1'], 'notHex'],
    [['16', '00', '00'], 'badStatus'],
    [['C0', '00', '00'], 'badStatus'],
    [['F0', '00', '00'], 'badStatus'],
    [['96', '80', '00'], 'badData'],
    [['96', '00', 'FF'], 'badData'],
  ] as const)('rejects %s', (fields, kind) => {
    expect(parseRawMessage(fields)).toMatchObject({ ok: false, error: { kind } });
  });
});

describe('chooseDevice', () => {
  const device = (name: string) => ({
    id: name,
    name,
    manufacturer: '',
    hasInput: true,
    hasOutput: true,
  });
  const [through, inpulse, synth] = [
    device('Midi Through'),
    device('Inpulse 200'),
    device('Synth'),
  ];

  it.each([
    ['nothing', [], null, false, null],
    ['the first of several others', [through, synth], null, false, 'Midi Through'],
    ['an Inpulse before others', [through, inpulse], null, false, 'Inpulse 200'],
    ['an Inpulse that arrives later', [through, inpulse], through, false, 'Inpulse 200'],
    ['what was picked by hand', [through, inpulse], through, true, 'Midi Through'],
    ['an unplugged Inpulse', [through], inpulse, false, 'Inpulse 200'],
    ['the same device while it is there', [through, synth], synth, false, 'Synth'],
    ['another device when it has gone', [through], synth, false, 'Midi Through'],
    ['the last device when none are left', [], synth, false, 'Synth'],
  ])('chooses %s', (_name, devices, selected, pinned, expected) => {
    expect(chooseDevice(devices, selected, pinned)).toBe(expected);
  });
});

describe('MessageMonitor', () => {
  it('limits the table, the delays and the recording, but not the count', () => {
    let time = 0;
    const monitor = new MessageMonitor(
      () => time,
      () => undefined,
    );
    for (let index = 0; index <= RECORDING_LIMIT; index += 1) {
      time += 100;
      monitor.record({ bytes: bytes(0xb0, 0, index % 128), timeMs: time - 2 });
    }
    expect(monitor.snapshot()).toMatchObject({
      messageCount: RECORDING_LIMIT + 1,
      recordedCount: RECORDING_LIMIT,
      perSecond: 10,
      peakPerSecond: 10,
      delay: { min: 2, max: 2, samples: DELAY_SAMPLE_LIMIT },
    });
    expect(monitor.snapshot().entries).toHaveLength(TABLE_LIMIT);
    expect(monitor.recording()).toHaveLength(RECORDING_LIMIT);
  });

  it('empties a paused table when cleared', () => {
    const monitor = new MessageMonitor(
      () => 0,
      () => undefined,
    );
    monitor.record({ bytes: bytes(0xb0, 0, 1), timeMs: 0 });
    monitor.setPaused(true);
    monitor.clear();
    expect(monitor.snapshot()).toMatchObject({ entries: [], paused: true });
  });
});

it('runs and cancels tasks on the real clock', () => {
  vi.useFakeTimers();
  const [kept, cancelled] = [vi.fn(), vi.fn()];
  timeoutScheduler.after(10, kept);
  timeoutScheduler.after(10, cancelled)();
  vi.advanceTimersByTime(10);
  expect(kept).toHaveBeenCalledOnce();
  expect(cancelled).not.toHaveBeenCalled();
  vi.useRealTimers();
});
