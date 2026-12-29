import { StatusBadge, type Status } from '../ui';

const borders: Readonly<Record<Status, string>> = {
  pass: 'border-l-good',
  warn: 'border-l-warn',
  fail: 'border-l-bad',
  unknown: 'border-l-muted',
  running: 'border-l-accent',
};

export interface VerdictSummaryProps {
  readonly status: Status;
  readonly title: string;
  readonly reason: string;
}

/** A verdict and its reason, announced to screen readers whenever it changes. */
export function VerdictSummary({ status, title, reason }: VerdictSummaryProps) {
  return (
    <div
      role="status"
      className={`flex items-start justify-between gap-6 rounded-lg border border-l-4 border-line bg-surface p-5 ${borders[status]}`}
    >
      <div>
        <p className="text-lg font-semibold">{title}</p>
        <p className="mt-1 max-w-prose text-sm text-muted">{reason}</p>
      </div>
      <StatusBadge status={status} />
    </div>
  );
}
