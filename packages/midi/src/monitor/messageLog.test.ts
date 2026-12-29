import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MessageLog } from './messageLog';

const message = (timeMs: number) => ({ bytes: Uint8Array.of(0x90, 1, 1), timeMs });
const sequences = (log: MessageLog) => log.entries().map(({ sequence }) => sequence);

describe('MessageLog', () => {
  it('always holds the most recent messages, oldest first', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 8 }), fc.nat(30), (capacity, count) => {
        const log = new MessageLog(capacity);
        for (let time = 1; time <= count; time += 1) log.append(message(time));
        const times = log.entries().map((entry) => entry.message.timeMs);
        const all = Array.from({ length: count }, (_, index) => index + 1);
        expect(times).toEqual(all.slice(-capacity));
        expect(sequences(log)).toEqual(times);
      }),
    );
  });

  it('keeps counting after a clear', () => {
    const log = new MessageLog(2);
    for (const time of [1, 2, 3]) log.append(message(time));
    log.clear();
    expect(log.entries()).toEqual([]);
    expect(log.append(message(4)).sequence).toBe(4);
    log.append(message(5));
    log.append(message(6));
    expect(sequences(log)).toEqual([5, 6]);
  });

  it('returns the same array until something changes', () => {
    const log = new MessageLog(2);
    const before = log.entries();
    expect(log.entries()).toBe(before);
    log.append(message(1));
    expect(log.entries()).not.toBe(before);
    expect(before).toEqual([]);
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects a capacity of %s', (capacity) => {
    expect(() => new MessageLog(capacity)).toThrow(RangeError);
  });
});
