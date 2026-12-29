import type { ReactNode } from 'react';

export interface PageHeaderProps {
  readonly title: string;
  readonly summary: string;
  /** Optional controls or a status badge, shown opposite the title. */
  readonly actions?: ReactNode;
}

/** The heading block at the top of every Studio screen. */
export function PageHeader({ title, summary, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-2 max-w-prose text-muted">{summary}</p>
      </div>
      {actions}
    </header>
  );
}
