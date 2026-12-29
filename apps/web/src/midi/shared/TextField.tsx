import type { ComponentPropsWithRef } from 'react';

/** The look of every text box and list on the MIDI screens. */
export const fieldClass =
  'min-h-10 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted hover:border-muted';

export interface TextFieldProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'onChange' | 'className'
> {
  /** Read by screen readers. Used where a column heading or nearby text labels it for the eye. */
  readonly 'aria-label': string;
  readonly onChange: (text: string) => void;
}

/** A one-line text box for use inside tables and rows. */
export function TextField({ onChange, ...rest }: TextFieldProps) {
  return (
    <input
      type="text"
      className={fieldClass}
      onChange={(event) => onChange(event.target.value)}
      {...rest}
    />
  );
}
