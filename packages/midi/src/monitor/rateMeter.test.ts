import { describe, expect, it } from 'vitest';
import { RateMeter } from './rateMeter';

describe('RateMeter', () => {
  it('counts messages in the window and forgets older ones', () => {
    let time = 0;
    const meter = new RateMeter({ now: () => time });
    expect(meter.perSecond()).toBe(0);
    for (time of [0, 100, 600]) meter.record();
    expect(meter.perSecond()).toBe(3);
    time = 1000; // the message at 0 is now exactly one window old
    expect(meter.perSecond()).toBe(2);
    time = 5000;
    expect(meter.perSecond()).toBe(0);
  });

  it('scales other window lengths to one second', () => {
    const meter = new RateMeter({ now: () => 0, windowMs: 500 });
    meter.record();
    meter.record();
    expect(meter.perSecond()).toBe(4);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects a window of %s', (windowMs) => {
    expect(() => new RateMeter({ now: () => 0, windowMs })).toThrow(RangeError);
  });
});
