import { createContext, use } from 'react';
import { useStore } from 'zustand';
import { useServices, type StudioServices } from '../../services';
import { MidiSession, type MidiSessionState } from './MidiSession';

/** Replaces the session, so that tests can control its timing. The app leaves it empty. */
export const MidiSessionContext = createContext<MidiSession | null>(null);

const sessions = new WeakMap<StudioServices, MidiSession>();

/** The one session that belongs to these services, created when first asked for. */
export const midiSessionFor = (services: StudioServices): MidiSession => {
  const existing = sessions.get(services);
  if (existing) return existing;
  const created = new MidiSession(services);
  sessions.set(services, created);
  return created;
};

/** The shared session. It outlives every screen, so connecting once is enough. */
export const useMidiSession = (): MidiSession => {
  const services = useServices();
  return use(MidiSessionContext) ?? midiSessionFor(services);
};

/** Reads from the shared session and re-renders only when the selected value changes. */
export const useMidiState = <T>(selector: (state: MidiSessionState) => T): T =>
  useStore(useMidiSession().state, selector);
