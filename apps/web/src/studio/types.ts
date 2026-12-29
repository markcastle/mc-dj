import type { ComponentType } from 'react';

/** One entry in the Studio's navigation. */
export interface StudioScreen {
  /** Used in the address (`#/id`) and as the key of the screen's report section. */
  readonly id: string;
  readonly title: string;
  /** A few words under the title in the navigation. */
  readonly summary: string;
  readonly Component: ComponentType;
}

/** At least one screen, as the first is where unknown addresses end up. */
export type StudioScreens = readonly [StudioScreen, ...StudioScreen[]];
