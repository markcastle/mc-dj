/** The outcome of a check, as shown in a {@link StatusBadge}. */
export type Status = 'pass' | 'warn' | 'fail' | 'unknown' | 'running';

/** How a status looks and reads. The icon and word carry the meaning; colour only reinforces it. */
export interface StatusStyle {
  readonly word: string;
  readonly icon: string;
  readonly className: string;
}

/** The single place where statuses are given an icon, a word and a colour. */
export const statusStyles: Readonly<Record<Status, StatusStyle>> = {
  pass: { word: 'Pass', icon: '✓', className: 'border-good/40 bg-good/10 text-good' },
  warn: { word: 'Warning', icon: '!', className: 'border-warn/40 bg-warn/10 text-warn' },
  fail: { word: 'Fail', icon: '✕', className: 'border-bad/40 bg-bad/10 text-bad' },
  unknown: { word: 'Not tested', icon: '?', className: 'border-line bg-surface text-muted' },
  running: { word: 'Running', icon: '◌', className: 'border-accent/50 bg-accent/10 text-ink' },
};
