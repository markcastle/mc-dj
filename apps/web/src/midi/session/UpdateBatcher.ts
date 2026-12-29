import type { Scheduler } from './scheduler';

/** Ten updates a second look live, and are far fewer than the messages a jog wheel sends. */
export const UPDATE_INTERVAL_MS = 100;

/**
 * Merges any number of update requests into one screen update per interval.
 *
 * It does nothing while no one asks, so an idle Studio costs nothing.
 */
export class UpdateBatcher {
  readonly #scheduler: Scheduler;
  readonly #update: () => void;
  #pending = false;

  constructor(scheduler: Scheduler, update: () => void) {
    this.#scheduler = scheduler;
    this.#update = update;
  }

  /** Asks for an update soon. Cheap enough to call for every message. */
  request(): void {
    if (this.#pending) return;
    this.#pending = true;
    this.#scheduler.after(UPDATE_INTERVAL_MS, () => {
      this.#pending = false;
      this.#update();
    });
  }
}
