import { describe, expect, it } from 'vitest';
import { assembleRecording } from './assembleRecording';

describe('assembleRecording', () => {
  it('places blocks by frame, leaves gaps silent and trims both ends', () => {
    const chunks = [
      { frame: 8, samples: Float32Array.of(1, 2, 3) },
      { frame: 13, samples: Float32Array.of(4, 5, 6) },
    ];
    expect([...assembleRecording(chunks, 9, 6)]).toEqual([2, 3, 0, 0, 4, 5]);
  });
});
