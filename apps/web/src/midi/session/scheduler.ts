/** Runs work later. Injected so that tests decide when time passes. */
export interface Scheduler {
  /** Runs `task` once after `delayMs`. Call the returned function to cancel it. */
  readonly after: (delayMs: number, task: () => void) => () => void;
}

/** The real clock. */
export const timeoutScheduler: Scheduler = {
  after: (delayMs, task) => {
    const id = setTimeout(task, delayMs);
    return () => clearTimeout(id);
  },
};
