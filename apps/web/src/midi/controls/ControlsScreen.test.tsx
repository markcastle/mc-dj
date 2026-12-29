// @vitest-environment jsdom
import type { Control } from '@mc-dj/midi';
import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { draftProfile } from '../profile';
import { INPULSE, renderMidiScreen } from '../testBench';
import { ControlsScreen } from './ControlsScreen';

const start = async () => {
  const view = renderMidiScreen(ControlsScreen);
  const controller = view.midiAccess.plug(INPULSE);
  await view.connect();
  return { ...view, controller };
};
const region = (name: string) => within(screen.getByRole('region', { name }));
const item = (group: string, name: string) => {
  const row = region(group).getByText(name).closest('li');
  if (!row) throw new Error(`No row for ${name}`);
  return row;
};

/** Every message needed to pass one control. */
const fullTest = (control: Control): number[][] => {
  const note = (channel: number, number: number) => [
    [0x90 | channel, number, 127],
    [0x90 | channel, number, 0],
  ];
  const cc = ([channel, number]: readonly [number, number], ...values: number[]) =>
    values.map((value) => [0xb0 | channel, number, value]);
  switch (control.type) {
    case 'button':
      return note(...control.in);
    case 'absolute':
      return cc(control.in, 0, 127);
    case 'absolute14':
      return [0, 127].flatMap((value) => [...cc(control.msb, value), ...cc(control.lsb, value)]);
    case 'relative':
      return cc(control.in, 1, 127);
    case 'jog':
      return [...cc(control.in, 1, 127), ...(control.touch ? note(...control.touch) : [])];
    case 'pad':
      return Object.values(control.modes).flatMap((offset) =>
        note(control.in[0], control.in[1] + offset),
      );
  }
};

it('lists every control before anything is connected', () => {
  const { section } = renderMidiScreen(ControlsScreen);
  expect(screen.getByText(/^0 of \d+ controls passed$/)).toBeInTheDocument();
  expect(item('Deck A', 'Play')).toHaveTextContent('Still to do: press, release');
  expect(item('Pads', 'Deck B: Pad 1')).toHaveTextContent('hot cue, roll, fx, sampler');
  expect(screen.getByText('None so far.')).toBeInTheDocument();
  expect(section('controls')).toBeUndefined();
});

it('ticks a control off, step by step, and points out the last one touched', async () => {
  const { controller, pass, section } = await start();
  expect(section('controls')).toMatchObject({ status: 'unknown' });
  controller.receive([0x91, 7, 127]);
  controller.receive([0x94, 7, 127]);
  pass();
  expect(item('Deck A', 'Play')).toHaveTextContent(/Last touched.*release\. Also seen with Shift/);
  expect(item('Deck A', 'Play')).toHaveTextContent('Partial');
  expect(region('Progress').getByText('Deck A: Play').parentElement).toHaveTextContent(
    'pressed, with Shift',
  );
  controller.receive([0x91, 7, 0]);
  controller.receive([0xb0, 0, 64]);
  pass();
  expect(item('Deck A', 'Play')).toHaveTextContent('Passed');
  expect(item('Deck A', 'Play')).not.toHaveTextContent('Last touched');
  expect(item('Mixer and browser', 'Crossfader')).toHaveTextContent('Last touched');
  expect(section('controls')).toMatchObject({ status: 'warn', data: { passed: 1 } });
});

it('lists unknown messages and records what the person says they are', async () => {
  const { controller, pass, section, user } = await start();
  controller.receive([0x96, 0x44, 127]);
  controller.receive([0x86, 0x44, 0]);
  controller.receive([0xbf, 0x01, 5]);
  controller.receive([0xf8]);
  controller.receive([0xe1, 0, 64]);
  pass();
  expect(region('Progress').getByText('E1 00 40')).toBeInTheDocument();
  const [pad, wheel, clock, bend] = region('Unknown messages').getAllByRole('row').slice(1);
  expect(pad).toHaveTextContent('96Note7 (profile 6)0x44 (68)0 to 1272');
  expect(wheel).toHaveTextContent('BFControl change16 (profile 15)0x01 (1)51');
  expect(clock).toHaveTextContent('F8Other---1');
  expect(bend).toHaveTextContent('E1Pitch bend2 (profile 1)-81921');
  await user.type(
    screen.getByRole('textbox', { name: 'What sent status 96, number 0x44 (68)' }),
    'Pad 5',
  );
  await user.type(screen.getByRole('textbox', { name: /wrong name/ }), 'Sync is Cue');
  expect(section('controls')).toMatchObject({
    status: 'warn',
    summary: expect.stringContaining('4 unknown addresses') as string,
    data: {
      remarks: 'Sync is Cue',
      unknown: [
        {
          status: 0x96,
          channel: 6,
          number: 0x44,
          count: 2,
          note: 'Pad 5',
          examples: ['96 44 7F', '86 44 00'],
        },
        { status: 0xbf, note: '' },
        { status: 0xf8, channel: null, number: null },
        { status: 0xe1, number: null, minValue: 8192 },
      ],
    },
  });
  await user.click(screen.getByRole('button', { name: 'Start again' }));
  expect(screen.getByText('None so far.')).toBeInTheDocument();
  expect(section('controls')).toMatchObject({ status: 'unknown', data: { remarks: '' } });
});

it('passes when every control was tested and nothing was unknown', async () => {
  const { controller, pass, section, user } = await start();
  for (const message of draftProfile.profile.controls.flatMap(fullTest)) {
    controller.receive(message);
  }
  pass();
  expect(section('controls')).toMatchObject({ status: 'pass', data: { progress: 1, unknown: [] } });
  await user.type(screen.getByRole('textbox', { name: /wrong name/ }), 'x');
  expect(section('controls')).toMatchObject({ status: 'warn' });
});
