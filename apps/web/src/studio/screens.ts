import { AUDIO_ROUTING_ID, AudioRoutingScreen } from '../audio/AudioRoutingScreen';
import { LATENCY_ID, LatencyScreen } from '../audio/LatencyScreen';
import { ENVIRONMENT_ID, EnvironmentScreen } from '../environment/EnvironmentScreen';
import { ControlsScreen } from '../midi/controls/ControlsScreen';
import { JogScreen } from '../midi/jog/JogScreen';
import { LedsScreen } from '../midi/leds/LedsScreen';
import { MidiMonitorScreen } from '../midi/monitor/MidiMonitorScreen';
import { CONTROLS_ID, JOG_ID, LEDS_ID, MIDI_ID } from '../midi/report/ids';
import type { StudioScreens } from './types';

/**
 * Every Studio screen, in navigation order. To add a screen, add a line here.
 *
 * A screen reports its result by calling `useReportSection` with the same id, which is also
 * what lights up its navigation badge.
 */
// prettier-ignore
export const screens: StudioScreens = [
  { id: ENVIRONMENT_ID, title: 'Environment', summary: 'Browser and permissions', Component: EnvironmentScreen },
  { id: MIDI_ID, title: 'MIDI monitor', summary: 'Everything the controller sends', Component: MidiMonitorScreen },
  { id: CONTROLS_ID, title: 'Controls', summary: 'Buttons, knobs, faders and pads', Component: ControlsScreen },
  { id: JOG_ID, title: 'Jog wheels', summary: 'Resolution, speed and touch', Component: JogScreen },
  { id: LEDS_ID, title: 'LEDs', summary: 'Lights on the controller', Component: LedsScreen },
  { id: AUDIO_ROUTING_ID, title: 'Audio routing', summary: 'Speakers and headphones', Component: AudioRoutingScreen },
  { id: LATENCY_ID, title: 'Latency', summary: 'Delay from click to sound', Component: LatencyScreen },
];
