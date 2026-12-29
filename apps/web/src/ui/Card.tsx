import { useId, type ReactNode } from 'react';

export interface CardProps {
  readonly title: string;
  /** One sentence under the title saying what the card is for. */
  readonly description?: string;
  readonly children: ReactNode;
}

/** A titled panel. It is a labelled region, so assistive technology can jump straight to it. */
export function Card({ title, description, children }: CardProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="rounded-xl border border-line bg-panel p-6">
      <h3 id={titleId} className="text-base font-semibold">
        {title}
      </h3>
      {description !== undefined && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
