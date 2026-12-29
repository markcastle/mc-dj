// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ServicesContext } from '../../services';
import { createTestServices } from '../../services/testServices';
import { createBench, INPULSE, renderMidiScreen } from '../testBench';
import { ConnectionCard } from './ConnectionCard';
import { MidiScreen } from './MidiScreen';

const Screen = () => (
  <MidiScreen title="Test" summary="For testing">
    <p>Content</p>
  </MidiScreen>
);

it('explains how to start, then finds a controller plugged in later', async () => {
  const { connect, midiAccess } = renderMidiScreen(Screen);
  expect(screen.getByText('Connect your controller to start')).toBeInTheDocument();
  await connect();
  expect(screen.getByText('MIDI is ready, but no device was found')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Connect MIDI' })).not.toBeInTheDocument();
  act(() => void midiAccess.plug(INPULSE));
  expect(screen.getByText('DJControl Inpulse 200 MK2 by Hercules')).toBeInTheDocument();
  expect(screen.getByText('Connected')).toBeInTheDocument();
});

it('says when it is waiting for the browser', async () => {
  let answer: () => void = () => undefined;
  const bench = createBench();
  const connect = bench.session.connect.bind(bench.session);
  const view = renderMidiScreen(Screen, bench);
  const { midi } = view.services;
  const original = midi.connect.bind(midi);
  midi.connect = async () => {
    await new Promise<void>((resolve) => {
      answer = resolve;
    });
    return original();
  };
  let done: Promise<void> = Promise.resolve();
  act(() => {
    done = connect();
  });
  expect(screen.getByText('Waiting for the browser')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Connect MIDI' })).toBeDisabled();
  await act(async () => {
    answer();
    await done;
  });
  expect(screen.getByText('No device')).toBeInTheDocument();
});

it('explains a refusal and lets the person try again', async () => {
  const { connect, midiAccess, user, section } = renderMidiScreen(Screen);
  midiAccess.failAccess();
  await connect();
  expect(screen.getByText('MIDI access was not allowed')).toBeInTheDocument();
  expect(screen.getByText(/Open the site settings/)).toBeInTheDocument();
  expect(section('midi')).toMatchObject({ status: 'fail', data: { error: 'denied' } });
  midiAccess.allowAccess();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('MIDI is ready, but no device was found')).toBeInTheDocument();
});

it('does not blame permissions when the MIDI service will not start', async () => {
  const { connect, midiAccess } = renderMidiScreen(Screen);
  midiAccess.failAccess(new DOMException('Failed', 'InvalidStateError'));
  await connect();
  expect(screen.getByText('MIDI could not be opened')).toBeInTheDocument();
  expect(screen.getByText(/Close other apps using the controller/)).toBeInTheDocument();
});

it('explains a browser without MIDI', async () => {
  const { connect, midiAccess, section } = renderMidiScreen(Screen);
  midiAccess.failAccess(new TypeError());
  await connect();
  expect(screen.getByText('This browser cannot use MIDI')).toBeInTheDocument();
  expect(section('midi')).toMatchObject({ status: 'fail', data: { error: 'unsupported' } });
});

it('offers a choice of devices, starting with the Inpulse', async () => {
  const { connect, midiAccess, user } = renderMidiScreen(Screen);
  midiAccess.plug({ name: 'Midi Through', hasOutput: false });
  const controller = midiAccess.plug(INPULSE);
  await connect();
  const picker = screen.getByRole('combobox', { name: 'Device to test' });
  expect(picker).toHaveDisplayValue('DJControl Inpulse 200 MK2');
  act(() => controller.unplug());
  expect(picker).toHaveDisplayValue('DJControl Inpulse 200 MK2 (unplugged)');
  expect(screen.getByText(/Your results are kept/)).toBeInTheDocument();
  await user.selectOptions(picker, 'Midi Through');
  expect(screen.getByText(/does not look like an Inpulse 200/)).toBeInTheDocument();
  expect(screen.getByText(/its lights cannot be tested/)).toBeInTheDocument();
});

it('says when the start-up message failed, and describes an output-only device', async () => {
  const { connect, midiAccess } = renderMidiScreen(Screen);
  midiAccess.plug({ name: 'Inpulse 200', hasInput: false }).failSends();
  await connect();
  expect(screen.getByText(/could not be asked for its knob positions/)).toBeInTheDocument();
  expect(screen.getByText(/It cannot send movements/)).toBeInTheDocument();
});

it('uses the session of the services when none is provided', () => {
  render(
    <ServicesContext value={createTestServices().services}>
      <ConnectionCard />
    </ServicesContext>,
  );
  expect(screen.getByRole('button', { name: 'Connect MIDI' })).toBeEnabled();
});
