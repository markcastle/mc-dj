import { compileProfile, herculesInpulse200Draft } from '@mc-dj/midi';

/** The profile every MIDI screen tests against, indexed once for the whole app. */
export const draftProfile = compileProfile(herculesInpulse200Draft);
