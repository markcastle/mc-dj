import { createContext, useContext, useEffect } from 'react';
import { useStore } from 'zustand';
import { reportStore, type ReportState, type ReportStore } from './reportStore';
import type { ReportSection } from './types';

/** Supplies the report store. Defaults to the app's own; tests provide a fresh one. */
export const ReportStoreContext = createContext<ReportStore>(reportStore);

/** Reads from the report store and re-renders when the selected value changes. */
export const useReportStore = <T>(selector: (state: ReportState) => T): T =>
  useStore(useContext(ReportStoreContext), selector);

/**
 * Keeps a screen's section of the report up to date.
 *
 * @param id - The screen's id in the registry, which is how its navigation badge finds the status.
 * @param section - What the screen has found, or `undefined` while it has nothing to say yet.
 * Memoise it (`useMemo`) so that it is only written when the findings change.
 */
export const useReportSection = (id: string, section: ReportSection | undefined): void => {
  const setSection = useReportStore((state) => state.setSection);
  useEffect(() => {
    if (section) setSection(id, section);
  }, [id, section, setSection]);
};
