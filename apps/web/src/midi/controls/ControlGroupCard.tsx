import type { ControlCoverage, CoverageStatus } from '@mc-dj/midi';
import { memo } from 'react';
import { Card, StatusBadge, type StatusBadgeProps } from '../../ui';
import { describeRemaining, fullName, shortName, type ControlGroup } from './controlNames';

const badges: Readonly<Record<CoverageStatus, StatusBadgeProps>> = {
  untested: { status: 'unknown', label: 'Untested' },
  partial: { status: 'warn', label: 'Partial' },
  passed: { status: 'pass', label: 'Passed' },
};

interface ControlRowProps {
  readonly name: string;
  readonly coverage: ControlCoverage;
  readonly isLast: boolean;
}

/** The tracker reuses the snapshot until something changes, so most rows skip most updates. */
const ControlRow = memo(function ControlRow({ name, coverage, isLast }: ControlRowProps) {
  return (
    <li
      className={`flex items-start justify-between gap-4 rounded-lg border px-3 py-2 ${
        isLast ? 'border-accent bg-accent/10' : 'border-transparent'
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {name}
          {isLast && <span className="ml-2 text-xs font-normal">Last touched</span>}
        </p>
        <p className="text-xs text-muted">
          {coverage.status === 'passed'
            ? 'Done'
            : `Still to do: ${describeRemaining(coverage.remaining)}`}
          {coverage.shiftSeen && '. Also seen with Shift'}
        </p>
      </div>
      <StatusBadge {...badges[coverage.status]} />
    </li>
  );
});

export interface ControlGroupCardProps {
  readonly group: ControlGroup;
  readonly coverage: ReadonlyMap<string, ControlCoverage>;
  readonly lastId: string | null;
}

/** One part of the controller, with the state of each control on it. */
export function ControlGroupCard({ group, coverage, lastId }: ControlGroupCardProps) {
  const isPads = group.controls.some(({ type }) => type === 'pad');
  const passed = group.controls.filter(({ id }) => coverage.get(id)?.status === 'passed').length;
  const progress = `${passed} of ${group.controls.length} passed.`;
  return (
    <Card
      title={group.title}
      description={isPads ? `${progress} Press and release each pad in every mode.` : progress}
    >
      <ul className="-mx-3 space-y-1">
        {group.controls.map(({ id }) => {
          const entry = coverage.get(id);
          return (
            entry && (
              <ControlRow
                key={id}
                name={isPads ? fullName(id) : shortName(id)}
                coverage={entry}
                isLast={id === lastId}
              />
            )
          );
        })}
      </ul>
    </Card>
  );
}
