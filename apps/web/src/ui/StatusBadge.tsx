import { statusStyles, type Status } from './status';

export interface StatusBadgeProps {
  readonly status: Status;
  /** Replaces the default word, for example "Not asked yet" instead of "Not tested". */
  readonly label?: string;
}

/** A small pill showing a status as an icon and a word, so it never relies on colour alone. */
export function StatusBadge({ status, label }: StatusBadgeProps) {
  const { word, icon, className } = statusStyles[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <span
        aria-hidden="true"
        className={status === 'running' ? 'motion-safe:animate-spin' : undefined}
      >
        {icon}
      </span>
      {label ?? word}
    </span>
  );
}
