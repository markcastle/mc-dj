import type { FakeControllerOptions } from '@mc-dj/midi/testing';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { createReportStore, ReportStoreContext } from '../report';
import { ServicesContext } from '../services';
import { createTestServices } from '../services/testServices';
import { MidiSession } from './session/MidiSession';
import type { Scheduler } from './session/scheduler';
import { MidiSessionContext } from './session/useMidiSession';

/** A clock that only moves when told to. Due tasks run in order as it passes them. */
export class ManualClock implements Scheduler {
  #time = 0;
  #tasks: { readonly due: number; readonly task: () => void }[] = [];

  readonly now = (): number => this.#time;

  readonly after = (delayMs: number, task: () => void) => {
    const entry = { due: this.#time + delayMs, task };
    this.#tasks.push(entry);
    return () => {
      this.#tasks = this.#tasks.filter((other) => other !== entry);
    };
  };

  advance(ms: number): void {
    const end = this.#time + ms;
    for (;;) {
      const [next] = this.#tasks.filter(({ due }) => due <= end).toSorted((a, b) => a.due - b.due);
      if (!next) break;
      this.#time = next.due;
      this.#tasks = this.#tasks.filter((other) => other !== next);
      next.task();
    }
    this.#time = end;
  }
}

export const INPULSE: FakeControllerOptions = {
  name: 'DJControl Inpulse 200 MK2',
  manufacturer: 'Hercules',
};

/** A session over fake hardware with a hand-driven clock. */
export const createBench = () => {
  const clock = new ManualClock();
  const { services, midiAccess } = createTestServices({ now: clock.now });
  const session = new MidiSession({ ...services, scheduler: clock });
  return { clock, services, midiAccess, session };
};

/** Everything a screen test needs: fake hardware, a clock and the report. */
export const renderMidiScreen = (Screen: ComponentType, bench = createBench()) => {
  const report = createReportStore();
  const { clock, services, session } = bench;
  const { unmount } = render(
    <ServicesContext value={services}>
      <ReportStoreContext value={report}>
        <MidiSessionContext value={session}>
          <Screen />
        </MidiSessionContext>
      </ReportStoreContext>
    </ServicesContext>,
  );
  return {
    ...bench,
    unmount,
    user: userEvent.setup(),
    /** One section of the report as the screens have written it so far. */
    section: (id: string) => report.getState().sections[id],
    /** Lets time pass, and with it any batched screen update. */
    pass: (ms = 100) => act(() => clock.advance(ms)),
    connect: async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Connect MIDI' }));
    },
  };
};
