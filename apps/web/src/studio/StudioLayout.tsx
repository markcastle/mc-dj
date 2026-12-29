import { useRef, type MouseEvent, type ReactNode } from 'react';

export interface StudioLayoutProps {
  /** Controls at the right of the header. */
  readonly actions: ReactNode;
  readonly navigation: ReactNode;
  /** Identifies the current screen, so that each one starts scrolled to the top. */
  readonly screenId: string;
  /** The current screen. */
  readonly children: ReactNode;
}

/** The frame around every screen: header, navigation and main content. */
export function StudioLayout({ actions, navigation, screenId, children }: StudioLayoutProps) {
  const mainRef = useRef<HTMLElement>(null);

  // The address hash belongs to screen navigation, so move focus without changing it.
  const skipToContent = (event: MouseEvent) => {
    event.preventDefault();
    mainRef.current?.focus();
  };

  return (
    <div className="flex min-h-full flex-col md:h-full">
      <a
        href="#main"
        onClick={skipToContent}
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:rounded-lg focus:bg-panel focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-4">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-xl font-semibold tracking-tight">MC-DJ</h1>
          <p className="text-sm text-muted">Hardware Diagnostic Studio</p>
        </div>
        {actions}
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {navigation}
        <main
          key={screenId}
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className="min-w-0 flex-1 p-6 outline-none md:overflow-y-auto md:p-8"
        >
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
