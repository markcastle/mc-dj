import { useMemo } from 'react';
import { useReportSection } from '../../report';
import { useMidiSession, useMidiState } from '../session/useMidiSession';
import { CONTROLS_ID, JOG_ID, LEDS_ID, MIDI_ID } from './ids';
import { controlsSection, jogSection, ledsSection, monitorSection } from './sections';

/**
 * Keeps the report sections of all four MIDI screens up to date.
 *
 * The screens share one session, so moving a fader while the monitor is open also counts on
 * the checklist. Writing every section from every screen keeps that out of a stale report.
 */
export const useMidiReport = (): void => {
  const { compiled } = useMidiSession();
  const connection = useMidiState((state) => state.connection);
  const device = useMidiState((state) => state.selected);
  const traffic = useMidiState((state) => state.traffic);
  const checklist = useMidiState((state) => state.checklist);
  const jogs = useMidiState((state) => state.jogs);
  const leds = useMidiState((state) => state.leds);

  useReportSection(
    MIDI_ID,
    useMemo(() => monitorSection(connection, device, traffic), [connection, device, traffic]),
  );
  useReportSection(
    CONTROLS_ID,
    useMemo(() => controlsSection(compiled, device, checklist), [compiled, device, checklist]),
  );
  useReportSection(
    JOG_ID,
    useMemo(() => jogSection(compiled, device, jogs), [compiled, device, jogs]),
  );
  useReportSection(
    LEDS_ID,
    useMemo(() => ledsSection(compiled, device, leds), [compiled, device, leds]),
  );
};
