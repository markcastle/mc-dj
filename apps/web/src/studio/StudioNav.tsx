import { hrefFor } from '../navigation/useHashRoute';
import { useReportStore } from '../report';
import { StatusBadge } from '../ui';
import type { StudioScreen, StudioScreens } from './types';

interface NavItemProps {
  readonly screen: StudioScreen;
  readonly isCurrent: boolean;
}

function NavItem({ screen, isCurrent }: NavItemProps) {
  const status = useReportStore((state) => state.sections[screen.id]?.status ?? 'unknown');
  return (
    <li>
      <a
        href={hrefFor(screen.id)}
        aria-current={isCurrent ? 'page' : undefined}
        className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-colors ${
          isCurrent ? 'border-accent bg-panel' : 'border-transparent hover:bg-panel'
        }`}
      >
        <span className="min-w-0">
          <span className="block text-sm font-medium">{screen.title}</span>
          <span className="mt-0.5 block text-xs text-muted">{screen.summary}</span>
        </span>
        <StatusBadge status={status} />
      </a>
    </li>
  );
}

export interface StudioNavProps {
  readonly screens: StudioScreens;
  readonly currentId: string;
}

/** The list of screens, each with the status of its latest result. */
export function StudioNav({ screens, currentId }: StudioNavProps) {
  return (
    <nav
      aria-label="Studio screens"
      className="shrink-0 border-b border-line p-4 md:w-80 md:overflow-y-auto md:border-r md:border-b-0"
    >
      <ul className="space-y-1">
        {screens.map((screen) => (
          <NavItem key={screen.id} screen={screen} isCurrent={screen.id === currentId} />
        ))}
      </ul>
    </nav>
  );
}
