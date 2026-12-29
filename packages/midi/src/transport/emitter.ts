import type { Unsubscribe } from '@mc-dj/core';

/**
 * A minimal list of listeners for one kind of event.
 *
 * Each subscription is independent: subscribing the same function twice calls it
 * twice, and each returned {@link Unsubscribe} removes only its own subscription.
 * Listeners may subscribe or unsubscribe while an event is being delivered; the
 * change takes effect from the next event.
 */
export class Emitter<T> {
  readonly #subscriptions = new Set<{ readonly listener: (event: T) => void }>();

  /** Starts calling `listener` for every later event. */
  subscribe(listener: (event: T) => void): Unsubscribe {
    const subscription = { listener };
    this.#subscriptions.add(subscription);
    return () => {
      this.#subscriptions.delete(subscription);
    };
  }

  /** Calls every current listener, in the order they subscribed. */
  emit(event: T): void {
    for (const { listener } of [...this.#subscriptions]) listener(event);
  }
}
