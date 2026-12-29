import { ENVIRONMENT_ID, EnvironmentScreen } from '../environment/EnvironmentScreen';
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
];
