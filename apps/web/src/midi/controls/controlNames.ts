import type { Control, ControlEvent } from '@mc-dj/midi';

/** Splits `headphoneCue` into `Headphone cue`, keeping EQ in capitals. */
const wordsFrom = (camelCase: string): string => {
  const words = camelCase
    .replace(/([A-Z]|\d+)/g, ' $1')
    .toLowerCase()
    .replace(/^eq\b/, 'EQ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** A control's name without its deck, for lists that already say which deck: `Headphone cue`. */
export const shortName = (controlId: string): string =>
  wordsFrom(controlId.slice(controlId.indexOf('.') + 1));

/** A control's full name for people: `Deck A: Headphone cue`. */
export const fullName = (controlId: string): string => {
  const deck = /^deck([AB])\./.exec(controlId)?.[1];
  return deck === undefined ? shortName(controlId) : `Deck ${deck}: ${shortName(controlId)}`;
};

/** Controls listed under one heading. */
export interface ControlGroup {
  readonly title: string;
  readonly controls: readonly Control[];
}

/** Sorts controls into the places a person would look for them on the hardware. */
export const groupControls = (controls: readonly Control[]): readonly ControlGroup[] => {
  const onDeck = (deck: 'A' | 'B') =>
    controls.filter((control) => control.deck === deck && control.type !== 'pad');
  return [
    { title: 'Deck A', controls: onDeck('A') },
    { title: 'Deck B', controls: onDeck('B') },
    {
      title: 'Mixer and browser',
      controls: controls.filter(({ deck, type }) => deck === undefined && type !== 'pad'),
    },
    { title: 'Pads', controls: controls.filter(({ type }) => type === 'pad') },
  ].filter((group) => group.controls.length > 0);
};

/**
 * Says what is left to do for a control. A pad needs a press and a release in every mode, so
 * a mode that still needs both is named once.
 */
export const describeRemaining = (remaining: readonly string[]): string => {
  const steps = remaining.flatMap((step) => {
    const mode = /^(.+) (press|release)$/.exec(step)?.[1];
    if (mode === undefined) return [step];
    const needsBoth = remaining.includes(`${mode} press`) && remaining.includes(`${mode} release`);
    if (!needsBoth) return [`${wordsFrom(mode).toLowerCase()} ${step.slice(mode.length + 1)}`];
    return step.endsWith('press') ? [wordsFrom(mode).toLowerCase()] : [];
  });
  return steps.join(', ');
};

const signed = (ticks: number): string => (ticks > 0 ? `+${ticks}` : String(ticks));

const describeDetail = (event: ControlEvent): string => {
  switch (event.kind) {
    case 'button':
      return event.pressed ? 'pressed' : 'released';
    case 'pad':
      return `${event.pressed ? 'pressed' : 'released'} in ${wordsFrom(event.mode).toLowerCase()} mode`;
    case 'touch':
      return event.touched ? 'touched' : 'let go';
    case 'absolute':
      return `at ${Math.round(event.value * 100)}%`;
    case 'relative':
    case 'jog':
      return `moved ${signed(event.ticks)}`;
  }
};

/** Describes what a control just did: `pressed, with Shift`. */
export const describeEvent = (event: ControlEvent): string =>
  `${describeDetail(event)}${event.shift ? ', with Shift' : ''}`;
