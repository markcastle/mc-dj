import type { ReactNode } from 'react';

export interface DataRowProps {
  readonly label: string;
  readonly value: ReactNode;
  /** A plain-English explanation shown under the label. */
  readonly hint?: string;
}

/** One label and value pair. Always place it inside a {@link DataList}. */
export function DataRow({ label, value, hint }: DataRowProps) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-start gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0">
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="text-right text-sm">{value}</dd>
      {hint !== undefined && <dd className="col-start-1 text-sm text-muted">{hint}</dd>}
    </div>
  );
}

/** The description list that holds {@link DataRow} items, with a rule between each. */
export function DataList({ children }: { readonly children: ReactNode }) {
  return <dl className="divide-y divide-line">{children}</dl>;
}
