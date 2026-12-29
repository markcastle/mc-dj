// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { draftProfile } from '../profile';
import { profileTicksPerRev } from '../report/sections';
import { INPULSE, renderMidiScreen } from '../testBench';
import { JogScreen } from './JogScreen';

const start = async () => {
  const view = renderMidiScreen(JogScreen);
  const controller = view.midiAccess.plug(INPULSE);
  await view.connect();
  const turn = (channel: number, cc: number, count: number, value = 1) => {
    for (let index = 0; index < count; index += 1) {
      controller.receive([0xb0 | channel, cc, value], index * 10);
    }
  };
  const measure = async (deck: 'A' | 'B', turnWheel: () => void) => {
    await view.user.click(
      screen.getByRole('button', { name: new RegExp(`(Start|again:) deck ${deck}`) }),
    );
    turnWheel();
    view.pass();
    await view.user.click(screen.getByRole('button', { name: `Stop deck ${deck}` }));
  };
  return { ...view, controller, turn, measure };
};
const deck = (name: string) => screen.getByRole('region', { name });

it('explains what to do but cannot start without a controller', () => {
  renderMidiScreen(JogScreen);
  expect(screen.getByText(/exactly 5 full turns/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Start deck A' })).toBeDisabled();
});

it('measures both decks and passes once touch was felt too', async () => {
  const { controller, turn, measure, section } = await start();
  turn(1, 0x0a, 50);
  await measure('A', () => {
    controller.receive([0x91, 8, 127]);
    turn(1, 0x0a, 1250);
    controller.receive([0x91, 8, 0]);
  });
  expect(deck('Deck A')).toHaveTextContent('Ticks per turn250');
  expect(deck('Deck A')).toHaveTextContent('Peak ticks per second100');
  expect(within(deck('Deck A')).getAllByText('Seen')).toHaveLength(2);
  expect(within(deck('Deck B')).getAllByText('Not seen yet')).toHaveLength(2);
  expect(section('jog')).toMatchObject({ status: 'warn' });
  await measure('B', () => {
    controller.receive([0x92, 8, 127]);
    turn(2, 0x0a, 620, 2);
    controller.receive([0x92, 8, 0]);
  });
  expect(section('jog')).toMatchObject({
    status: 'pass',
    data: {
      turns: 5,
      decks: {
        A: { ticksPerRev: 250, maxTicksPerMessage: 1, profileTicksPerRev: 248, touchOnSeen: true },
        B: { ticksPerRev: 248, maxTicksPerMessage: 2, topTicks: 1240 },
      },
    },
  });
});

it('shows progress while measuring', async () => {
  const { turn, user, pass } = await start();
  await user.click(screen.getByRole('button', { name: 'Start deck A' }));
  turn(1, 0x0a, 30);
  turn(1, 0x09, 4);
  pass();
  expect(deck('Deck A')).toHaveTextContent('Ticks this run: 30 (and 4 from the edge)');
  expect(deck('Deck A')).toHaveTextContent('Measuring');
});

it('explains a run without movement, and lets the person measure again', async () => {
  const { turn, measure, section } = await start();
  await measure('A', () => undefined);
  expect(deck('Deck A')).toHaveTextContent('hardly moved');
  expect(section('jog')).toMatchObject({ status: 'warn' });
  await measure('A', () => turn(1, 0x09, 1250));
  expect(deck('Deck A')).toHaveTextContent('switch Vinyl mode on');
  await measure('A', () => turn(1, 0x0a, 1250, 127));
  expect(deck('Deck A')).toHaveTextContent('counted backwards');
});

it('has no expected value for a deck the profile does not describe', () => {
  const profile = { ...draftProfile.profile, controls: [] };
  expect(profileTicksPerRev({ ...draftProfile, profile }, 'A')).toBeNull();
});
