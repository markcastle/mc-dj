// @vitest-environment jsdom
import { ok } from '@mc-dj/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createReportStore, ReportStoreContext } from '../report';
import { ServicesContext, type StudioServices } from '../services';
import { createTestServices } from '../services/testServices';
import { AudioStoreContext, createAudioStore } from './audioStore';
import { LatencyScreen } from './LatencyScreen';
import { failure, probeInfo } from './testRoutingProbe';

const inpulse = { id: 'inpulse', label: 'DJControl Inpulse' };

const setUp = (measureLoopback: StudioServices['measureLoopback'], opened = false) => {
  const report = createReportStore();
  const audio = createAudioStore();
  if (opened) audio.getState().outputOpened(inpulse, probeInfo(4));
  const { services } = createTestServices({ measureLoopback });
  render(
    <ServicesContext value={services}>
      <ReportStoreContext value={report}>
        <AudioStoreContext value={audio}>
          <LatencyScreen />
        </AudioStoreContext>
      </ReportStoreContext>
    </ServicesContext>,
  );
  return { report, audio };
};

const measured = (delayMs: number) =>
  Promise.resolve(ok({ delayMs, delaySamples: 1, confidence: 0.8 }));
const run = () => userEvent.click(screen.getByRole('button', { name: 'Run measurement' }));

it('points to the routing screen when nothing has been opened', () => {
  const { report } = setUp(() => measured(1));
  expect(screen.getByRole('link', { name: /Open an output/ })).toHaveAttribute('href', '#/audio');
  expect(screen.getByRole('status')).toHaveTextContent('Not measured yet');
  expect(report.getState().sections).toEqual({});
});

it('measures through the tested output, keeping every run', async () => {
  const measure = vi
    .fn<StudioServices['measureLoopback']>()
    .mockReturnValueOnce(measured(18))
    .mockReturnValueOnce(measured(24))
    .mockResolvedValueOnce(failure('noClearPeak', 'Try somewhere quiet.'));
  const { report } = setUp(measure, true);
  await run();
  expect(screen.getByRole('status')).toHaveTextContent('Looks good');
  await run();
  expect(screen.getByRole('status')).toHaveTextContent('Probably usable');
  await run();
  expect(measure).toHaveBeenCalledWith({ outputId: 'inpulse' });
  const table = screen.getByRole('table');
  expect(within(table).getAllByText('80%')).toHaveLength(2);
  expect(within(table).getByText(/No clear click was heard. Try somewhere/)).toBeInTheDocument();
  expect(screen.getByText('21.0 ms')).toBeInTheDocument();
  expect(report.getState().sections).toHaveProperty('latency.data.summary.count', 2);
});

it('blocks a second run while listening, and explains other failures', async () => {
  let finish: (value: Awaited<ReturnType<StudioServices['measureLoopback']>>) => void = () =>
    undefined;
  setUp(() => new Promise((resolve) => (finish = resolve)));
  await run();
  expect(screen.getByText('Listening')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Run measurement' })).toBeDisabled();
  finish(failure('notAllowed', 'Permission was refused.'));
  expect(await screen.findByText(/Permission was refused. Allow the microphone/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Run measurement' })).toBeEnabled();
});

it('shows the browser figures, and how to get the missing one', () => {
  const { audio } = setUp(() => measured(1), true);
  expect(screen.getByText('5.0 ms')).toBeInTheDocument();
  expect(screen.getByText('Not measured')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Play a tone/ })).toBeInTheDocument();
  expect(audio.getState().routing?.device).toEqual(inpulse);
});

it('shows a measured output latency', () => {
  const audio = createAudioStore();
  audio.getState().outputOpened(inpulse, { ...probeInfo(4), outputLatencyMs: 14 });
  render(
    <ServicesContext value={createTestServices().services}>
      <AudioStoreContext value={audio}>
        <LatencyScreen />
      </AudioStoreContext>
    </ServicesContext>,
  );
  expect(screen.getByText('14.0 ms')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
