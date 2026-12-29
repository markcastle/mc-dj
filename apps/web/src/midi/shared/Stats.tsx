/** One figure with its name. */
export interface Stat {
  readonly label: string;
  readonly value: string;
  readonly hint?: string;
}

/** A row of figures that are read at a glance. */
export function Stats({ stats }: { readonly stats: readonly Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map(({ label, value, hint }) => (
        <div key={label} className="rounded-xl border border-line bg-panel p-4">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
          {hint !== undefined && <dd className="mt-1 text-xs text-muted">{hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
