import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Answers, HeardAt } from './listeningTests';
import { assessRouting, describeChannelCount, fallbacksFor } from './routingVerdict';

const perfect: Answers = {
  'channel-1': 'speakers',
  'channel-2': 'speakers',
  'channel-3': 'headphones',
  'channel-4': 'headphones',
};
const assess = (answers: Answers, channelCount = 4) => assessRouting({ channelCount, answers });

describe('assessRouting', () => {
  it('passes when each channel was heard only where it belongs', () => {
    expect(assess(perfect)).toMatchObject({ status: 'pass', code: 'independent' });
    expect(assess({ ...perfect, master: 'speakers', cue: 'headphones' }).status).toBe('pass');
  });

  it.each([
    [1, 'Only 1 output channel is'],
    [2, 'Only 2 output channels are'],
    [3, 'Only 3 output channels are'],
  ])('fails with %i channels whatever was heard', (count, reason) => {
    const verdict = assess(perfect, count);
    expect(verdict).toMatchObject({ status: 'fail', code: 'tooFewChannels' });
    expect(verdict.reason).toContain(reason);
  });

  it('stays undecided and names the channels still to be played', () => {
    expect(assess({}).reason).toBe(
      'Play channel 1, channel 2, channel 3 and channel 4 and record where you heard each one.',
    );
    const three: Answers = {
      'channel-1': 'speakers',
      'channel-2': 'speakers',
      'channel-3': 'headphones',
    };
    expect(assess(three)).toMatchObject({
      status: 'unknown',
      reason: 'Play channel 4 and record where you heard it.',
    });
  });

  it('does not accept the pair tests in place of the four channels', () => {
    expect(assess({ master: 'speakers', cue: 'headphones' }).status).toBe('unknown');
  });

  it('fails when a channel is silent', () => {
    const verdict = assess({ ...perfect, 'channel-4': 'nothing' });
    expect(verdict).toMatchObject({ status: 'fail', code: 'silentChannel' });
    expect(verdict.reason).toContain('Channel 4 made no sound.');
  });

  it('fails as soon as one channel bleeds, without waiting for the rest', () => {
    expect(assess({ 'channel-1': 'both' })).toMatchObject({
      status: 'fail',
      code: 'bleed',
      reason: 'Channel 1 was heard in the speakers and the headphones at once.',
    });
    expect(assess({ 'channel-1': 'both', 'channel-3': 'both' }).reason).toBe(
      'Channel 1 and channel 3 were heard in the speakers and the headphones at once.',
    );
  });

  it('lets a pair test contradict four good channels', () => {
    expect(assess({ ...perfect, cue: 'both' })).toMatchObject({ status: 'fail', code: 'bleed' });
  });

  it('fails when a channel comes out of the wrong place', () => {
    const verdict = assess({ ...perfect, 'channel-3': 'speakers', 'channel-2': 'headphones' });
    expect(verdict.code).toBe('misrouted');
    expect(verdict.reason).toContain(
      'Channel 3 came out of the speakers instead of the headphones.',
    );
    expect(verdict.reason).toContain(
      'Channel 2 came out of the headphones instead of the speakers.',
    );
  });

  it('reports every kind of problem at once', () => {
    const { code, reason } = assess({
      'channel-1': 'nothing',
      'channel-2': 'both',
      'channel-3': 'speakers',
    });
    expect(code).toBe('silentChannel');
    expect(reason).toMatch(/Channel 1 made no sound.*Channel 2 was heard.*Channel 3 came out/);
  });

  it('recognises independent pairs that are swapped over', () => {
    const swapped: Answers = {
      'channel-1': 'headphones',
      'channel-2': 'headphones',
      'channel-3': 'speakers',
      'channel-4': 'speakers',
    };
    expect(assess({ ...swapped, master: 'headphones' })).toMatchObject({
      status: 'fail',
      code: 'swapped',
    });
    expect(assess({ ...swapped, master: 'both' }).code).toBe('bleed');
  });

  it('passes for exactly one combination of the four channel answers', async () => {
    const heardAt = fc.constantFrom<HeardAt>('speakers', 'headphones', 'both', 'nothing');
    await fc.assert(
      fc.property(fc.tuple(heardAt, heardAt, heardAt, heardAt), ([one, two, three, four]) => {
        const { status } = assess({
          'channel-1': one,
          'channel-2': two,
          'channel-3': three,
          'channel-4': four,
        });
        const correct =
          [one, two, three, four].join() === 'speakers,speakers,headphones,headphones';
        expect(status).toBe(correct ? 'pass' : 'fail');
      }),
    );
  });
});

describe('fallbacksFor', () => {
  const titles = (answers: Answers, count: number) =>
    fallbacksFor(assess(answers, count), count).map(({ title }) => title);

  it('offers alternatives, best first, only after a failure', () => {
    expect(titles({}, 2)).toEqual(['Split mono cue', 'A second output device']);
    expect(titles({}, 1)).toEqual(['A second output device']);
    expect(titles({ 'channel-1': 'both' }, 4)).toHaveLength(2);
    expect(titles({}, 4)).toEqual([]);
    expect(titles(perfect, 4)).toEqual([]);
  });

  it('suggests swapping in software when only the sides are wrong', () => {
    const swapped: Answers = {
      'channel-1': 'headphones',
      'channel-2': 'headphones',
      'channel-3': 'speakers',
      'channel-4': 'speakers',
    };
    expect(titles(swapped, 4)).toEqual(['Swap the pairs in software']);
  });
});

it('explains what a channel count means', () => {
  expect(describeChannelCount(4)).toMatch(/independent cue is possible/);
  expect(describeChannelCount(8)).toMatch(/independent cue is possible/);
  expect(describeChannelCount(2)).toMatch(/exposes only stereo/);
  expect(describeChannelCount(3)).toMatch(/Fewer than the four/);
});
