// @vitest-environment jsdom
import { appError, err, ok } from '@mc-dj/core';
import { act, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { INPULSE, renderMidiScreen } from '../testBench';
import { MidiMonitorScreen } from './MidiMonitorScreen';
import { createTextSaver, recordingFileName, type SaveText } from './saveText';

const start = async (saveText?: SaveText) => {
  const Screen = () => <MidiMonitorScreen {...(saveText && { saveText })} />;
  const view = renderMidiScreen(Screen);
  const controller = view.midiAccess.plug(INPULSE);
  await view.connect();
  return { ...view, controller };
};
const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const stat = (label: string) => screen.getByText(label).nextElementSibling;

it('is useful before anything is connected', () => {
  const { section } = renderMidiScreen(MidiMonitorScreen);
  expect(screen.getByText(/No messages yet/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
  expect(section('midi')).toBeUndefined();
});

it('shows messages newest first, in words, with the control they belong to', async () => {
  const { controller, pass, section } = await start();
  expect(section('midi')).toMatchObject({ status: 'unknown' });
  pass(1250);
  controller.receive([0x91, 0x07, 0x7f], 1248);
  controller.receive([0x9f, 0x40, 0x7f], 1249);
  controller.receive([0xb4, 0x08, 0x01], 1250);
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  pass();
  const [half, unknown, play] = rows();
  expect(half).toHaveTextContent('with Shift, half of a value');
  expect(unknown).toHaveTextContent('9F 40 7F');
  expect(unknown).toHaveTextContent('Unknown');
  expect(play).toHaveTextContent(
    '1.248 s91 07 7FNote on2 (profile 1)0x07 (7)127Deck A: Play deckA.play',
  );
  expect(stat('Per second')).toHaveTextContent('3');
  pass(2000);
  expect(stat('Per second')).toHaveTextContent('0');
  expect(stat('Peak per second')).toHaveTextContent('3');
  expect(section('midi')).toMatchObject({
    status: 'pass',
    data: {
      device: { name: INPULSE.name, manufacturer: 'Hercules' },
      messageCount: 3,
      peakMessagesPerSecond: 3,
      handlerDelayMs: { min: 0, median: 1, p95: 2, max: 2, samples: 3 },
    },
  });
});

it('holds the table while paused and keeps counting', async () => {
  const { controller, pass, user } = await start();
  controller.receive([0x91, 7, 127]);
  pass();
  await user.click(screen.getByRole('button', { name: 'Pause' }));
  controller.receive([0x91, 7, 0]);
  pass();
  expect(rows()).toHaveLength(1);
  expect(stat('Messages received')).toHaveTextContent('2');
  await user.click(screen.getByRole('button', { name: 'Resume' }));
  expect(rows()).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.getByText(/No messages yet/)).toBeInTheDocument();
});

it('downloads the recording and says how it went', async () => {
  const saveText = vi.fn<SaveText>((name) => ok(name));
  const { controller, pass, user } = await start(saveText);
  controller.receive([0x91, 7, 127], 12.5);
  pass();
  const download = screen.getByRole('button', { name: 'Download recording' });
  await user.click(download);
  expect(saveText.mock.calls[0]?.[1]).toBe('{"t":12.5,"b":[145,7,127]}\n');
  expect(screen.getByRole('status', { name: 'Recording result' })).toHaveTextContent(
    /^Saved mc-dj/,
  );
  saveText.mockReturnValue(err(appError('download-failed', 'No room')));
  await user.click(download);
  expect(screen.getByText('No room')).toBeInTheDocument();
});

it('keeps the connection and results when leaving and coming back', async () => {
  const { unmount, controller, session, clock, services, midiAccess } = await start();
  unmount();
  act(() => {
    controller.receive([0x91, 7, 127]);
    clock.advance(100);
  });
  renderMidiScreen(MidiMonitorScreen, { session, clock, services, midiAccess });
  expect(rows()).toHaveLength(1);
  expect(midiAccess.accessRequests).toBe(1);
});

it('saves text through the browser', () => {
  const link = { href: '', download: '', click: vi.fn() };
  const fake = { createElement: () => link } as unknown as Document;
  const URL = { createObjectURL: () => 'blob:1', revokeObjectURL: vi.fn() };
  expect(createTextSaver({ document: fake, URL })('a.jsonl', 'x')).toEqual(ok('a.jsonl'));
  expect(link).toMatchObject({ href: 'blob:1', download: 'a.jsonl' });
  expect(link.click).toHaveBeenCalledOnce();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
  link.click.mockImplementation(() => {
    throw new Error('blocked');
  });
  expect(createTextSaver({ document: fake, URL })('a.jsonl', 'x')).toMatchObject({
    ok: false,
    error: { message: 'The recording could not be saved: blocked' },
  });
  expect(recordingFileName(new Date('2026-01-02T03:04:05Z'))).toBe(
    'mc-dj-midi-recording-2026-01-02T03-04-05.jsonl',
  );
});
