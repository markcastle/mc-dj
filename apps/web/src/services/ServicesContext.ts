import { createContext, use } from 'react';
import type { StudioServices } from './types';

/** Carries the app's {@link StudioServices}. Provided once in `main.tsx`, and by tests. */
export const ServicesContext = createContext<StudioServices | null>(null);

/** The services for the current app or test. Throws if no provider is present, which is a bug. */
export function useServices(): StudioServices {
  const services = use(ServicesContext);
  if (!services) throw new Error('useServices must be used inside a ServicesContext provider');
  return services;
}
