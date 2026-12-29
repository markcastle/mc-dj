import { createStore } from 'zustand/vanilla';
import type { ReportSection, ReportSections } from './types';

export interface ReportState {
  readonly sections: ReportSections;
  /** Adds a section, or replaces the one already stored under `id`. */
  readonly setSection: (id: string, section: ReportSection) => void;
  /** Forgets every section. */
  readonly clear: () => void;
}

/** Creates an independent, empty store. Tests use this so they never share state. */
export const createReportStore = () =>
  createStore<ReportState>()((set) => ({
    sections: {},
    setSection: (id, section) =>
      set((state) => ({ sections: { ...state.sections, [id]: section } })),
    clear: () => set({ sections: {} }),
  }));

export type ReportStore = ReturnType<typeof createReportStore>;

/** The store the running app uses. Components reach it through `useReportStore`. */
export const reportStore = createReportStore();
