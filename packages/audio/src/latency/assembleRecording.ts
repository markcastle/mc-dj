/** One block of microphone samples, stamped with the context frame at which it began. */
export interface CaptureChunk {
  readonly frame: number;
  readonly samples: Float32Array;
}

/**
 * Lays captured blocks onto one timeline that starts at `startFrame`.
 *
 * Blocks are placed by their frame stamp and not simply joined, so a dropped block leaves
 * silence behind and does not shift everything after it, which would falsify the delay.
 */
export const assembleRecording = (
  chunks: readonly CaptureChunk[],
  startFrame: number,
  length: number,
): Float32Array<ArrayBuffer> => {
  const recording = new Float32Array(length);
  for (const { frame, samples } of chunks) {
    samples.forEach((sample, index) => {
      const position = frame + index - startFrame;
      if (position >= 0 && position < length) recording[position] = sample;
    });
  }
  return recording;
};
