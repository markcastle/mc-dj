import type { ReactNode } from 'react';

export interface ScrollTableProps {
  /** Names the table for screen readers. */
  readonly caption: string;
  readonly columns: readonly string[];
  /** The `<tr>` elements. */
  readonly children: ReactNode;
}

/** A table that scrolls inside its own box, by mouse or keyboard, with its headings in view. */
export function ScrollTable({ caption, columns, children }: ScrollTableProps) {
  return (
    <div
      role="group"
      aria-label={`${caption}, scrollable`}
      tabIndex={0}
      className="max-h-[30rem] overflow-auto rounded-lg border border-line"
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-panel">
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="border-b border-line px-3 py-2 font-medium whitespace-nowrap text-muted"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

/** A table cell with the standard spacing. `mono` suits bytes and numbers. */
export function Cell({
  children,
  mono = false,
}: {
  readonly children: ReactNode;
  readonly mono?: boolean;
}) {
  return (
    <td className={`px-3 py-2 ${mono ? 'font-mono text-xs whitespace-nowrap' : ''}`}>{children}</td>
  );
}
