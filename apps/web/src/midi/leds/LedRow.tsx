import { Button, StatusBadge, type StatusBadgeProps } from '../../ui';
import { fullName, shortName } from '../controls/controlNames';
import type { LedVerdict } from './LedBench';

const badges: Readonly<Record<LedVerdict | 'untested', StatusBadgeProps>> = {
  lit: { status: 'pass', label: 'Lit correctly' },
  dark: { status: 'warn', label: 'Did not light' },
  untested: { status: 'unknown' },
};

interface VerdictButtonProps {
  readonly label: string;
  readonly name: string;
  readonly chosen: boolean;
  readonly disabled: boolean;
  readonly onClick: () => void;
}

function VerdictButton({ label, name, chosen, disabled, onClick }: VerdictButtonProps) {
  return (
    <Button
      aria-label={`${name}: ${label}`}
      aria-pressed={chosen}
      disabled={disabled}
      onClick={onClick}
      className={chosen ? 'border-accent! bg-accent/10!' : ''}
    >
      {chosen && (
        <span aria-hidden="true" className="mr-1.5">
          ✓
        </span>
      )}
      {label}
    </Button>
  );
}

export interface LedRowProps {
  readonly controlId: string;
  /** Whether we last switched it on. The controller cannot tell us if it really is. */
  readonly on: boolean;
  readonly verdict: LedVerdict | undefined;
  readonly canSend: boolean;
  /** False until there has been a controller to look at. */
  readonly canJudge: boolean;
  readonly onSwitch: (on: boolean) => void;
  readonly onVerdict: (verdict: LedVerdict) => void;
}

/** One light: switch it, look at the controller, and say what happened. */
export function LedRow({
  controlId,
  on,
  verdict,
  canSend,
  canJudge,
  onSwitch,
  onVerdict,
}: LedRowProps) {
  const name = fullName(controlId);
  return (
    <li
      className={`rounded-lg border p-3 ${on ? 'border-accent bg-accent/10' : 'border-transparent'}`}
    >
      <p className="flex items-center justify-between gap-3 text-sm font-medium">
        <span>
          {shortName(controlId)}
          {on && <span className="ml-2 text-xs font-normal">Switched on</span>}
        </span>
        <StatusBadge {...badges[verdict ?? 'untested']} />
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button aria-label={`${name}: On`} disabled={!canSend} onClick={() => onSwitch(true)}>
          On
        </Button>
        <Button aria-label={`${name}: Off`} disabled={!canSend} onClick={() => onSwitch(false)}>
          Off
        </Button>
        <VerdictButton
          label="Lit correctly"
          name={name}
          chosen={verdict === 'lit'}
          disabled={!canJudge}
          onClick={() => onVerdict('lit')}
        />
        <VerdictButton
          label="Did not light"
          name={name}
          chosen={verdict === 'dark'}
          disabled={!canJudge}
          onClick={() => onVerdict('dark')}
        />
      </div>
    </li>
  );
}
