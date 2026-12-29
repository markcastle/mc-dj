import { browserAudioContexts, browserWait } from './audioContext.browser';
import { RoutingProbe } from './RoutingProbe';

/** A {@link RoutingProbe} that plays through this browser's real audio outputs. */
export const createBrowserRoutingProbe = (): RoutingProbe =>
  new RoutingProbe({ contexts: browserAudioContexts, wait: browserWait });
