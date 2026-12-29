import { useHashRoute, type RouteIds } from './navigation/useHashRoute';
import type { SaveReport } from './report';
import { saveReportToDisk } from './report/downloadReport.browser';
import { ExportReportButton } from './studio/ExportReportButton';
import { screens as studioScreens } from './studio/screens';
import { StudioLayout } from './studio/StudioLayout';
import { StudioNav } from './studio/StudioNav';
import type { StudioScreens } from './studio/types';

export interface AppProps {
  /** Defaults to the registry in `studio/screens.ts`. */
  readonly screens?: StudioScreens;
  readonly saveReport?: SaveReport;
}

/** The Hardware Diagnostic Studio: picks the current screen and puts it in the layout. */
export function App({ screens = studioScreens, saveReport = saveReportToDisk }: AppProps) {
  const [first, ...rest] = screens;
  const ids: RouteIds = [first.id, ...rest.map((screen) => screen.id)];
  const currentId = useHashRoute(ids);
  const { Component } = screens.find((screen) => screen.id === currentId) ?? first;

  return (
    <StudioLayout
      screenId={currentId}
      actions={<ExportReportButton saveReport={saveReport} />}
      navigation={<StudioNav screens={screens} currentId={currentId} />}
    >
      <Component />
    </StudioLayout>
  );
}
