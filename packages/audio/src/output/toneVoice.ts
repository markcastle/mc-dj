import type { AudioContextLike, AudioNodeLike } from './webAudio';

/** Fade length. Long enough to remove clicks, short enough to feel immediate. */
export const TONE_RAMP_SECONDS = 0.02;

/** Deliberately modest: these tones may go straight into headphones. */
export const TONE_LEVEL = 0.2;

/** Schedules slightly ahead so that no change lands in audio which is already rendered. */
const LEAD_SECONDS = 0.005;

/** From asking a tone to stop until it is silent. A replacement tone waits this long. */
export const TONE_RELEASE_SECONDS = LEAD_SECONDS + TONE_RAMP_SECONDS;

const CHANNEL_FREQUENCIES = [440, 554.37, 659.25, 880] as const;

/**
 * The pitch in Hz that identifies a channel by ear.
 *
 * Channels 1 to 4 climb through an A major chord. Later channels repeat the pattern an
 * octave higher each time, wrapping after three octaves so that they stay audible.
 */
export const toneFrequency = (channelIndex: number): number => {
  const base = CHANNEL_FREQUENCIES[channelIndex % CHANNEL_FREQUENCIES.length] ?? 440;
  const octave = Math.floor(channelIndex / CHANNEL_FREQUENCIES.length) % 3;
  return base * 2 ** octave;
};

/** A tone that is sounding, or about to. */
export interface ToneVoice {
  /** Fades out, then frees the nodes. Call once. */
  stop(): void;
}

/** What {@link startTone} needs to know. */
export interface ToneOptions {
  readonly context: AudioContextLike;
  /** The merger whose input number equals the output channel number. */
  readonly merger: AudioNodeLike;
  readonly channelIndex: number;
  /** Seconds to wait first, so that a previous tone can finish fading. */
  readonly delaySeconds: number;
}

/** Fades in a steady tone on exactly one merger input. */
export const startTone = ({
  context,
  merger,
  channelIndex,
  delaySeconds,
}: ToneOptions): ToneVoice => {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  const { gain } = envelope;
  const startAt = context.currentTime + LEAD_SECONDS + delaySeconds;

  oscillator.frequency.value = toneFrequency(channelIndex);
  gain.value = 0;
  gain.setValueAtTime(0, startAt);
  gain.linearRampToValueAtTime(TONE_LEVEL, startAt + TONE_RAMP_SECONDS);

  oscillator.connect(envelope);
  envelope.connect(merger, 0, channelIndex);
  oscillator.addEventListener('ended', () => {
    oscillator.disconnect();
    envelope.disconnect();
  });
  oscillator.start(startAt);

  return {
    stop: () => {
      const now = context.currentTime;
      const releaseAt = now + LEAD_SECONDS;
      const progress = Math.min(1, Math.max(0, (releaseAt - startAt) / TONE_RAMP_SECONDS));
      gain.cancelScheduledValues(now);
      // Cancelling also drops the silent starting point if it had not been reached yet.
      if (startAt > now) gain.setValueAtTime(0, Math.min(startAt, releaseAt));
      // If the fade-in was cut short, this point lies on the same line as the cancelled
      // ramp, so the level carries on smoothly instead of snapping back to zero.
      gain.linearRampToValueAtTime(TONE_LEVEL * progress, releaseAt);
      gain.linearRampToValueAtTime(0, releaseAt + TONE_RAMP_SECONDS);
      oscillator.stop(releaseAt + TONE_RAMP_SECONDS);
    },
  };
};
