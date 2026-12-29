import { StatusBadge } from '../ui';
import type { Verdict } from './assessEnvironment';

const borders: Readonly<Record<Verdict['status'], string>> = {
  pass: 'border-l-good',
  warn: 'border-l-warn',
  fail: 'border-l-bad',
};

export interface VerdictBannerProps {
  /** `undefined` while checks are still running. */
  readonly verdict: Verdict | undefined;
}

/** The overall answer, announced to screen readers when it arrives. */
export function VerdictBanner({ verdict }: VerdictBannerProps) {
  return (
    <div
      role="status"
      className={`flex items-start justify-between gap-6 rounded-xl border border-l-4 border-line bg-panel p-6 ${verdict ? borders[verdict.status] : ''}`}
    >
      <div>
        <p className="text-lg font-semibold">{verdict?.title ?? 'Checking this browser'}</p>
        {verdict && <p className="mt-1 text-sm text-muted">{verdict.summary}</p>}
      </div>
      <StatusBadge status={verdict?.status ?? 'running'} />
    </div>
  );
}
