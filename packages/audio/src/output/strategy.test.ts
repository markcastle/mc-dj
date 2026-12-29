import { describe, expect, it } from 'vitest';
import { chooseOutputStrategy, describeOutputStrategy } from './strategy';

describe('chooseOutputStrategy', () => {
  it.each([
    [0, 'stereoMaster'],
    [1, 'stereoMaster'],
    [2, 'splitMono'],
    [3, 'splitMono'],
    [4, 'quad'],
    [8, 'quad'],
  ] as const)('chooses for %i channels: %s', (channels, strategy) => {
    expect(chooseOutputStrategy(channels)).toBe(strategy);
  });
});

describe('describeOutputStrategy', () => {
  it('has distinct copy for each strategy', () => {
    const titles = (['quad', 'splitMono', 'stereoMaster'] as const).map(
      (strategy) => describeOutputStrategy(strategy).title,
    );
    expect(new Set(titles).size).toBe(3);
  });
});
