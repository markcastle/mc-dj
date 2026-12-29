import type { Control, ControlEvent } from '../profile';

/** How close to an end stop a knob or fader must get. Worn hardware may never send 0 or 1. */
const END_STOP_MARGIN = 0.05;

const pressSteps = (prefix = ''): readonly string[] => [`${prefix}press`, `${prefix}release`];
const turnSteps: readonly string[] = ['clockwise', 'anticlockwise'];

const turned = (ticks: number): readonly string[] => {
  if (ticks === 0) return [];
  return [ticks > 0 ? 'clockwise' : 'anticlockwise'];
};

/**
 * Everything a person must do to prove a control works, as short names for a checklist.
 *
 * A pad has a separate address in every mode, so each mode needs its own press and release.
 * A jog surface with a touch sensor also has to report being touched and let go.
 */
export const requiredSteps = (control: Control): readonly string[] => {
  switch (control.type) {
    case 'button':
      return pressSteps();
    case 'absolute':
    case 'absolute14':
      return ['minimum', 'maximum'];
    case 'relative':
      return turnSteps;
    case 'jog':
      return control.touch === undefined ? turnSteps : [...turnSteps, 'touch', 'let go'];
    case 'pad':
      return Object.keys(control.modes).flatMap((mode) => pressSteps(`${mode} `));
  }
};

/** The steps one event proves. Empty for a fader in mid travel, for example. */
export const stepsShownBy = (event: ControlEvent): readonly string[] => {
  switch (event.kind) {
    case 'button':
      return [event.pressed ? 'press' : 'release'];
    case 'pad':
      return [`${event.mode} ${event.pressed ? 'press' : 'release'}`];
    case 'touch':
      return [event.touched ? 'touch' : 'let go'];
    case 'relative':
    case 'jog':
      return turned(event.ticks);
    case 'absolute':
      if (event.value <= END_STOP_MARGIN) return ['minimum'];
      return event.value >= 1 - END_STOP_MARGIN ? ['maximum'] : [];
  }
};
