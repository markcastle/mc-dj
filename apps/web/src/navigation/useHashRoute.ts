import { useSyncExternalStore } from 'react';

/** Route ids in display order. There is always at least one, so there is always a fallback. */
export type RouteIds = readonly [string, ...string[]];

/** The link target for a route, for example `#/environment`. */
export const hrefFor = (id: string): string => `#/${id}`;

/** Finds the route a hash points at, falling back to the first route for anything unknown. */
export const resolveRoute = (hash: string, ids: RouteIds): string =>
  ids.find((id) => hrefFor(id) === hash) ?? ids[0];

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

const readHash = () => window.location.hash;

/** The id of the current route. Follows links, the back button and typed addresses. */
export const useHashRoute = (ids: RouteIds): string =>
  resolveRoute(useSyncExternalStore(subscribe, readHash), ids);
