import type { ComponentPropsWithRef } from 'react';

const variants = {
  primary: 'border-transparent bg-accent-strong text-white hover:bg-accent-strong/85',
  secondary: 'border-line bg-panel text-ink hover:border-muted',
} as const;

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  /** `primary` for the main action on a screen, `secondary` (the default) for everything else. */
  readonly variant?: keyof typeof variants;
}

/** A native button with the app's styling. Accepts every normal button attribute. */
export function Button({
  variant = 'secondary',
  type = 'button',
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}
