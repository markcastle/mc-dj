import type { AudioError } from '@mc-dj/audio';
import type { ReactNode } from 'react';
import { adviceFor } from './describeAudioError';

const tones = {
  warning: { icon: '!', className: 'border-warn/40 bg-warn/10', iconClassName: 'text-warn' },
  error: { icon: '✕', className: 'border-bad/40 bg-bad/10', iconClassName: 'text-bad' },
  info: { icon: 'i', className: 'border-line bg-surface', iconClassName: 'text-muted' },
} as const;

export interface NoticeProps {
  readonly tone: keyof typeof tones;
  readonly title: string;
  readonly children?: ReactNode;
  /** A button that deals with whatever the notice is about. */
  readonly action?: ReactNode;
}

/** A message inside a card. Errors are announced to screen readers as soon as they appear. */
export function Notice({ tone, title, children, action }: NoticeProps) {
  const { icon, className, iconClassName } = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 text-sm ${className}`}
    >
      <div className="flex min-w-0 flex-1 basis-72 gap-3">
        <span aria-hidden="true" className={`w-3 text-center font-bold ${iconClassName}`}>
          {icon}
        </span>
        <div>
          <p className="font-medium">{title}</p>
          {children !== undefined && <div className="mt-1 max-w-prose text-muted">{children}</div>}
        </div>
      </div>
      {action}
    </div>
  );
}

export interface AudioErrorNoticeProps {
  readonly error: AudioError;
  readonly action?: ReactNode;
}

/** An audio failure in plain English, with what to do about it. */
export function AudioErrorNotice({ error, action }: AudioErrorNoticeProps) {
  return (
    <Notice tone="error" title={error.message} action={action}>
      {adviceFor(error)}
    </Notice>
  );
}
