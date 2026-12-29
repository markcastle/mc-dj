const CLICK_SECONDS = 0.005;
const START_HZ = 1000;
const END_HZ = 8000;
const PEAK = 0.5;

/**
 * Builds the click used by the loopback test: a 5 ms sweep from 1 kHz to 8 kHz.
 *
 * A sweep matches itself at only one alignment, so its arrival can be pinned to a single
 * sample. A plain beep would match again at every cycle. The range suits small speakers
 * and laptop microphones, and the smooth envelope avoids a harsh edge.
 */
export const createClick = (sampleRate: number): Float32Array<ArrayBuffer> => {
  const length = Math.max(1, Math.round(sampleRate * CLICK_SECONDS));
  return Float32Array.from({ length }, (_, index) => {
    const seconds = index / sampleRate;
    const phase =
      2 *
      Math.PI *
      (START_HZ * seconds + ((END_HZ - START_HZ) * seconds ** 2) / (2 * CLICK_SECONDS));
    const envelope = Math.sin((Math.PI * (index + 0.5)) / length) ** 2;
    return PEAK * envelope * Math.sin(phase);
  });
};
