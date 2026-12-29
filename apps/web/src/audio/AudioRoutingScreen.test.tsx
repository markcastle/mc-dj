// @vitest-environment jsdom
import { ok } from '@mc-dj/core';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createReportStore, ReportStoreContext } from '../report';
import { ServicesContext, type StudioServices } from '../services';
import { createTestServices } from '../services/testServices';
import { AudioRoutingScreen } from './AudioRoutingScreen';
import { AudioStoreContext, createAudioStore } from './audioStore';
import { failure, FakeRoutingProbe, probeInfo, testDevices } from './testRoutingProbe';
import { LATENCY_POLL_MS } from './useRoutingProbe';

const listing = (devices = testDevices, labelsHidden = false) =>
  Promise.resolve(ok({ devices, labelsHidden }));

const setUp = (overrides: Partial<StudioServices> = {}) => {
  const probe = new FakeRoutingProbe();
  const report = createReportStore();
  const audio = createAudioStore();
  const { services } = createTestServices({
    createRoutingProbe: () => probe,
    listAudioOutputs: () => listing(),
    ...overrides,
  });
  const show = () =>
    render(
      <ServicesContext value={services}>
        <ReportStoreContext value={report}>
          <AudioStoreContext value={audio}>
            <AudioRoutingScreen />
          </AudioStoreContext>
        </ReportStoreContext>
      </ServicesContext>,
    );
  return { probe, report, audio, show, ...show() };
};

const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => userEvent.click(button(name));

const openOutput = async () => {
  await screen.findByRole('radio', { name: /DJControl/ });
  await click('Open output');
  await screen.findByRole('region', { name: '3. Listen' });
};

const answer = async (label: string, heardAt: string) => {
  await click(`Play ${label}`);
  const group = screen.getByRole('radiogroup', { name: `Where did you hear ${label}?` });
  await userEvent.click(within(group).getByRole('radio', { name: heardAt }));
};

afterEach(() => {
  vi.useRealTimers();
});

describe('choosing an output', () => {
  it('preselects the controller and opens it', async () => {
    const { probe } = setUp();
    expect(await screen.findByRole('radio', { name: /DJControl/ })).toBeChecked();
    await openOutput();
    expect(probe.calls).toEqual(['open inpulse']);
    expect(screen.getByText('Open: DJControl Inpulse 200 MK2')).toBeInTheDocument();
  });

  it('opens a different output when one is chosen', async () => {
    const { probe } = setUp();
    await userEvent.click(await screen.findByRole('radio', { name: 'Laptop Speakers' }));
    await click('Open output');
    expect(probe.calls).toEqual(['open laptop']);
    expect(await screen.findByText(/does not mention the controller/)).toBeInTheDocument();
  });

  it('reveals hidden names on request, then finds the controller', async () => {
    let unlocked = false;
    setUp({
      listAudioOutputs: () => (unlocked ? listing() : listing([{ id: '', label: '' }], true)),
      unlockDeviceLabels: () => {
        unlocked = true;
        return Promise.resolve(true);
      },
    });
    expect(await screen.findByText(/nothing is recorded/)).toBeInTheDocument();
    await click('Show device names');
    expect(await screen.findByRole('radio', { name: /DJControl/ })).toBeChecked();
    expect(screen.queryByText(/nothing is recorded/)).not.toBeInTheDocument();
  });

  it('carries on with the default output when the microphone is refused', async () => {
    const { probe } = setUp({ listAudioOutputs: () => listing([], false) });
    await userEvent.click(await screen.findByRole('button', { name: 'Show device names' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('names stay hidden');
    await click('Open output');
    expect(probe.calls).toEqual(['open ']);
  });

  it('warns when no output looks like the controller, and can look again', async () => {
    let plugged = false;
    setUp({ listAudioOutputs: () => listing(plugged ? testDevices : testDevices.slice(0, 2)) });
    expect(await screen.findByText(/No output here looks like/)).toBeInTheDocument();
    plugged = true;
    await click('Refresh list');
    expect(await screen.findByRole('radio', { name: /DJControl/ })).toBeChecked();
  });

  it('explains a failure to list outputs and still offers the default', async () => {
    setUp({
      listAudioOutputs: () => Promise.resolve(failure('deviceListFailed', 'Cannot list.')),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot list.');
    expect(screen.getByRole('radio', { name: 'System default output' })).toBeChecked();
  });
});

describe('listening', () => {
  it('reaches a pass and reports every answer', async () => {
    const { report } = setUp();
    await openOutput();
    expect(screen.getByText(/independent cue is possible/)).toBeInTheDocument();
    await answer('Channel 1', 'Speakers only');
    await answer('Channel 2', 'Speakers only');
    await answer('Channel 3', 'Headphones only');
    expect(screen.getByRole('status')).toHaveTextContent('Play channel 4');
    await answer('Channel 4', 'Headphones only');
    expect(screen.getByRole('status')).toHaveTextContent('Master and cue play independently');
    await userEvent.type(screen.getByLabelText('Operating system and notes'), 'macOS');
    expect(report.getState().sections).toHaveProperty('audio.status', 'pass');
    expect(report.getState().sections).toHaveProperty('audio.data.notes', 'macOS');
    expect(report.getState().sections).toHaveProperty('audio.data.answers.channel-4', 'headphones');
  });

  it('accepts an answer only after the sound has been played', async () => {
    setUp();
    await openOutput();
    const group = screen.getByRole('radiogroup', { name: 'Where did you hear Channel 1?' });
    expect(within(group).getByRole('radio', { name: 'Both' })).toBeDisabled();
    await answer('Channel 1', 'Both');
    expect(screen.getByRole('status')).toHaveTextContent('Master and cue are mixed together');
    expect(screen.getByText('Split mono cue')).toBeInTheDocument();
    await click('Clear answers');
    expect(screen.getByRole('status')).toHaveTextContent('Not enough answers yet');
  });

  it('plays one sound at a time and stops it on request', async () => {
    const { probe } = setUp();
    await openOutput();
    await click('Play Channel 1');
    await click('Play Cue pair (3-4)');
    expect(screen.getAllByRole('button', { name: /^Stop/ })).toHaveLength(1);
    await click('Stop Cue pair (3-4)');
    expect(screen.queryByRole('button', { name: /^Stop/ })).not.toBeInTheDocument();
    expect(probe.calls.slice(1)).toEqual(['tone 0', 'pair cue', 'stop']);
  });

  it('fails a stereo output straight away and offers fallbacks', async () => {
    const { probe } = setUp();
    probe.nextOpen = ok(probeInfo(2));
    await openOutput();
    expect(screen.getByText(/exposes only stereo/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Not enough channels');
    expect(screen.queryByRole('button', { name: 'Play Channel 3' })).not.toBeInTheDocument();
  });

  it('describes a mono output', async () => {
    const { probe } = setUp();
    probe.nextOpen = ok(probeInfo(1));
    await openOutput();
    expect(screen.getByText('output channel')).toBeInTheDocument();
  });

  it('reads the output latency while a tone plays', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { probe, audio } = setUp();
    await openOutput();
    probe.nextLatency = ok({ baseLatencyMs: 5, outputLatencyMs: null });
    await click('Play Channel 1');
    act(() => {
      vi.advanceTimersByTime(LATENCY_POLL_MS);
    });
    expect(screen.getByText('Play a tone to measure')).toBeInTheDocument();
    probe.nextLatency = ok({ baseLatencyMs: 5, outputLatencyMs: 12.34 });
    act(() => {
      vi.advanceTimersByTime(LATENCY_POLL_MS);
    });
    expect(screen.getByText('12.3 ms')).toBeInTheDocument();
    expect(audio.getState().routing?.measuredOutputLatencyMs).toBe(12.34);
  });
});

describe('when something goes wrong', () => {
  it('explains a failed open and tries the same output again', async () => {
    const { probe, report } = setUp();
    probe.nextOpen = failure('outputFailed', 'The chosen output is not available.');
    await screen.findByRole('radio', { name: /DJControl/ });
    await click('Open output');
    expect(await screen.findByRole('alert')).toHaveTextContent(/not available.*USB cable/);
    expect(report.getState().sections).toHaveProperty('audio.data.error.kind', 'outputFailed');
    probe.nextOpen = ok(probeInfo(4));
    await click('Try again');
    expect(await screen.findByRole('region', { name: '3. Listen' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says nothing when an open was overtaken by something newer', async () => {
    const { probe, audio } = setUp();
    probe.nextOpen = failure('superseded');
    await screen.findByRole('radio', { name: /DJControl/ });
    await click('Open output');
    expect(audio.getState().failure).toBeNull();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('closes the output when a tone cannot play, keeping the answers', async () => {
    const { probe } = setUp();
    await openOutput();
    await answer('Channel 1', 'Speakers only');
    probe.nextPlay = failure('outputFailed', 'The chosen output has gone.');
    await click('Play Channel 2');
    expect(screen.getByRole('alert')).toHaveTextContent('The chosen output has gone.');
    expect(probe.calls.at(-1)).toBe('close');
    expect(button('Play Channel 1')).toBeDisabled();
    probe.nextPlay = ok(undefined);
    await click('Try again');
    expect(await screen.findByRole('button', { name: 'Play Channel 2' })).toBeEnabled();
    const group = screen.getByRole('radiogroup', { name: 'Where did you hear Channel 1?' });
    expect(within(group).getByRole('radio', { name: 'Speakers only' })).toBeChecked();
  });

  it('closes on leaving, and offers to open again on return', async () => {
    const { probe, unmount, show } = setUp();
    await openOutput();
    unmount();
    expect(probe.calls.at(-1)).toBe('close');
    show();
    expect(await screen.findByText(/is closed/)).toBeInTheDocument();
    expect(button('Play Channel 1')).toBeDisabled();
    await click('Open it again');
    expect(button('Play Channel 1')).toBeEnabled();
  });
});
