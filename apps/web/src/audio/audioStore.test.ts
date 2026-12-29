import { ok } from '@mc-dj/core';
import { expect, it } from 'vitest';
import { createAudioStore, measurementOutput } from './audioStore';
import { toRoutingReport } from './routingReport';
import { audioError, failure, probeInfo } from './testRoutingProbe';

const inpulse = { id: 'inpulse', label: 'DJControl Inpulse' };
const laptop = { id: 'laptop', label: 'Laptop' };

const openedStore = () => {
  const store = createAudioStore();
  store.getState().outputOpened(inpulse, probeInfo(4));
  store.getState().testPlayed('channel-1');
  store.getState().testPlayed('channel-1');
  store.getState().answer('channel-1', 'speakers');
  store.getState().outputLatencyRead(9);
  return store;
};

it('keeps answers when the same output is opened again', () => {
  const store = openedStore();
  store.getState().outputOpened(inpulse, probeInfo(4));
  expect(store.getState().routing).toMatchObject({
    played: ['channel-1'],
    answers: { 'channel-1': 'speakers' },
    measuredOutputLatencyMs: 9,
  });
});

it('starts again for another output, or when the channel count changed', () => {
  const other = openedStore();
  other.getState().outputOpened(laptop, probeInfo(4));
  expect(other.getState().routing).toMatchObject({ device: laptop, played: [], answers: {} });
  const changed = openedStore();
  changed.getState().outputOpened(inpulse, probeInfo(2));
  expect(changed.getState().routing?.answers).toEqual({});
});

it('drops results on failure only when they belong to another output', () => {
  const same = openedStore();
  same.getState().outputFailed(inpulse, audioError('outputFailed'));
  expect(same.getState().routing?.device).toEqual(inpulse);
  same.getState().outputOpened(inpulse, probeInfo(4));
  expect(same.getState().failure).toBeNull();

  const other = openedStore();
  other.getState().outputFailed(laptop, audioError('outputFailed'));
  expect(other.getState().routing).toBeNull();
});

it('ignores answers while no output has been opened', () => {
  const store = createAudioStore();
  store.getState().answer('channel-1', 'both');
  expect(store.getState().routing).toBeNull();
});

it('numbers loopback runs and knows which output they should use', () => {
  const store = createAudioStore();
  expect(measurementOutput(store.getState()).id).toBe('');
  store.getState().addRun(laptop, failure('noClearPeak'));
  store.getState().addRun(laptop, ok({ delayMs: 1, delaySamples: 48, confidence: 1 }));
  expect(store.getState().runs.map((run) => run.number)).toEqual([1, 2]);
  expect(measurementOutput(openedStore().getState())).toEqual(inpulse);
});

it('reports nothing, then notes, then a failure, then full results', () => {
  const store = createAudioStore();
  expect(toRoutingReport(store.getState())).toBeUndefined();
  store.getState().setNotes('  Windows 11 ');
  expect(toRoutingReport(store.getState())).toEqual({
    status: 'unknown',
    summary: 'No audio output has been tested yet.',
    data: { error: null, notes: 'Windows 11' },
  });
  store.getState().outputFailed(inpulse, audioError('outputFailed', 'It has gone.'));
  expect(toRoutingReport(store.getState())?.summary).toBe(
    '"DJControl Inpulse" could not be tested. It has gone.',
  );

  const report = toRoutingReport(openedStore().getState());
  expect(report).toMatchObject({
    status: 'unknown',
    data: {
      device: { label: 'DJControl Inpulse', looksLikeController: true },
      probe: probeInfo(4),
      measuredOutputLatencyMs: 9,
      played: ['channel-1'],
      answers: { 'channel-1': 'speakers', 'channel-2': null, cue: null },
      verdict: { code: 'needsAnswers' },
      error: null,
      notes: '',
    },
  });
  expect(JSON.parse(JSON.stringify(report))).toEqual(report);
});
