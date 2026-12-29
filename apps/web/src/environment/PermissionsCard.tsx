import { Card, DataList, DataRow, StatusBadge, type StatusBadgeProps } from '../ui';
import type { PermissionAnswer, PermissionAnswers, PermissionId } from './types';

const badges: Readonly<Record<PermissionAnswer, StatusBadgeProps>> = {
  granted: { status: 'pass', label: 'Allowed' },
  denied: { status: 'warn', label: 'Blocked' },
  prompt: { status: 'unknown', label: 'Not asked yet' },
  unavailable: { status: 'unknown', label: 'Browser does not say' },
};

const rows: readonly { id: PermissionId; label: string; hint: string }[] = [
  { id: 'midi', label: 'MIDI devices', hint: 'Needed to talk to the controller.' },
  { id: 'microphone', label: 'Microphone', hint: 'Used to measure sound delay.' },
];

export interface PermissionsCardProps {
  /** `undefined` while the browser is still being asked. */
  readonly answers: PermissionAnswers | undefined;
}

/** Shows which permissions the user has already allowed or blocked. */
export function PermissionsCard({ answers }: PermissionsCardProps) {
  return (
    <Card title="Permissions" description="You will be asked when a test first needs one.">
      <DataList>
        {rows.map(({ id, label, hint }) => (
          <DataRow
            key={id}
            label={label}
            hint={hint}
            value={<StatusBadge {...(answers ? badges[answers[id]] : { status: 'running' })} />}
          />
        ))}
      </DataList>
    </Card>
  );
}
