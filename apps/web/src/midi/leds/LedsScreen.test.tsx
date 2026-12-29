// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { draftProfile } from '../profile';
import { INPULSE, renderMidiScreen } from '../testBench';
import { ledControlIds, SENT_LOG_LIMIT, SWEEP_STEP_MS } from './LedBench';
import { LedsScreen } from './LedsScreen';

const start = async () => {
  const view = renderMidiScreen(LedsScreen);
  const controller = view.midiAccess.plug(INPULSE);
  await view.connect();
  /** What was sent after the start-up message, as plain arrays. */
  const sent = () => controller.sent.slice(1).map((bytes) => [...bytes]);
  const press = (name: string) => view.user.click(screen.getByRole('button', { name }));
  return { ...view, controller, sent, press };
};

it('explains that a controller is needed', () => {
  renderMidiScreen(LedsScreen);
  expect(screen.getByText(/once a controller is connected/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sweep all' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Deck A: Play: On' })).toBeDisabled();
  expect(screen.getByText('Nothing sent yet.')).toBeInTheDocument();
});

it('explains a device without an output', async () => {
  const { midiAccess, connect } = renderMidiScreen(LedsScreen);
  midiAccess.plug({ ...INPULSE, hasOutput: false });
  await connect();
  expect(screen.getByText(/This device has no MIDI output/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
});

it('switches a light and records what the person saw', async () => {
  const { sent, press, section } = await start();
  expect(section('leds')).toMatchObject({ status: 'unknown' });
  await press('Deck A: Play: On');
  expect(screen.getByText('Switched on')).toBeInTheDocument();
  await press('Deck A: Play: Lit correctly');
  await press('Deck A: Play: Off');
  await press('Deck B: Cue: Did not light');
  expect(sent()).toEqual([
    [0x91, 7, 127],
    [0x91, 7, 0],
  ]);
  expect(section('leds')).toMatchObject({
    status: 'warn',
    data: { verdicts: { 'deckA.play': 'lit', 'deckB.cue': 'dark', 'deckA.cue': 'untested' } },
  });
  expect(screen.getByRole('button', { name: 'Deck B: Cue: Did not light' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await press('Deck B: Cue: Did not light');
  expect(section('leds')).toMatchObject({ data: { verdicts: { 'deckB.cue': 'untested' } } });
});

it('passes when every light was correct', async () => {
  const { session, section } = await start();
  act(() => {
    for (const id of ledControlIds(draftProfile)) session.leds.setVerdict(id, 'lit');
  });
  expect(section('leds')).toMatchObject({ status: 'pass' });
});

it('sweeps through every light, one at a time', async () => {
  const { sent, press, pass } = await start();
  const count = ledControlIds(draftProfile).length;
  await press('Sweep all');
  expect(sent()).toHaveLength(1);
  pass(SWEEP_STEP_MS);
  expect(sent()).toHaveLength(3);
  expect(screen.getAllByText('Switched on')).toHaveLength(1);
  pass(SWEEP_STEP_MS * count);
  expect(sent()).toHaveLength(count * 2);
  expect(screen.queryByText('Switched on')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sweep all' })).toBeEnabled();
});

it('stops a sweep on request, on leaving and on unplugging', async () => {
  const { sent, press, pass, controller, unmount } = await start();
  await press('Sweep all');
  await press('Stop sweep');
  pass(SWEEP_STEP_MS * 3);
  expect(sent()).toHaveLength(2);
  await press('Sweep all');
  act(() => controller.unplug());
  pass(SWEEP_STEP_MS * 3);
  expect(screen.getByRole('button', { name: 'Sweep all' })).toBeDisabled();
  act(() => controller.replug());
  const before = sent().length;
  await press('Sweep all');
  unmount();
  pass(SWEEP_STEP_MS * 3);
  expect(sent()).toHaveLength(before + 2);
});

it('ends a sweep that cannot send, and shows why', async () => {
  const { press, controller } = await start();
  controller.failSends();
  await press('Sweep all');
  expect(screen.getByRole('button', { name: 'Sweep all' })).toBeEnabled();
  expect(screen.getByText(/The browser could not send/)).toBeInTheDocument();
});

it('switches everything off at once', async () => {
  const { press, sent } = await start();
  await press('Deck A: Play: On');
  await press('Deck B: Play: On');
  await press('All off');
  expect(sent().slice(2)).toEqual([
    [0x91, 7, 0],
    [0x92, 7, 0],
  ]);
});

it('sends bytes typed by hand and keeps the note about them', async () => {
  const { press, sent, user, section } = await start();
  await press('Send');
  await user.type(screen.getByRole('textbox', { name: /What happened after 96 00 7F/ }), 'Blue');
  const number = screen.getByRole('textbox', { name: 'Number (hex)' });
  await user.clear(number);
  await press('Send');
  expect(screen.getByRole('alert')).toHaveTextContent('Type one or two hex digits');
  await user.type(number, '1a');
  await user.clear(screen.getByRole('textbox', { name: 'Status (hex)' }));
  await user.type(screen.getByRole('textbox', { name: 'Status (hex)' }), '97');
  await user.clear(screen.getByRole('textbox', { name: 'Value (hex)' }));
  await user.type(screen.getByRole('textbox', { name: 'Value (hex)' }), '5{Enter}');
  expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  expect(sent()).toEqual([
    [0x96, 0, 127],
    [0x97, 0x1a, 5],
  ]);
  expect(section('leds')).toMatchObject({
    status: 'warn',
    data: {
      rawMessages: [
        { hex: '96 00 7F', note: 'Blue', problem: null },
        { hex: '97 1A 05', note: '', problem: null },
      ],
    },
  });
});

it('limits the log but never drops a message typed by hand', async () => {
  const { session } = await start();
  act(() => {
    session.leds.sendRaw(Uint8Array.of(0x96, 0, 1));
    for (let index = 0; index < SENT_LOG_LIMIT + 5; index += 1) {
      session.leds.send(Uint8Array.of(0x96, 0, 0), 'Test');
    }
  });
  const table = screen.getByRole('table', { name: 'Sent messages, newest first' });
  expect(within(table).getAllByRole('row')).toHaveLength(SENT_LOG_LIMIT + 1);
  expect(session.leds.snapshot().rawSends).toHaveLength(1);
  expect(session.leds.setLight('crossfader', true)).toBe(false);
});
