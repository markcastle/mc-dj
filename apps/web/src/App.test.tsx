// @vitest-environment jsdom
import { appError, err, ok } from '@mc-dj/core';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { App, type AppProps } from './App';
import { createReportStore, ReportStoreContext, type SaveReport } from './report';
import type { StudioScreens } from './studio/types';

const fakeScreens: StudioScreens = [
  { id: 'one', title: 'One', summary: 'First', Component: () => <p>Screen one</p> },
  { id: 'two', title: 'Two', summary: 'Second', Component: () => <p>Screen two</p> },
];

const renderApp = (props: AppProps = {}) => {
  const store = createReportStore();
  render(
    <ReportStoreContext value={store}>
      <App screens={fakeScreens} {...props} />
    </ReportStoreContext>,
  );
  return store;
};

const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });

afterEach(() => {
  window.location.hash = '';
});

it('opens the registered Environment screen by default', async () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'MC-DJ' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Environment' })).toBeInTheDocument();
  // jsdom has no Web MIDI or Web Audio, so the real registry reports an unsupported browser.
  expect(await screen.findByText('Not supported')).toBeInTheDocument();
});

it('shows the screen in the address and marks it as current', () => {
  renderApp();
  expect(screen.getByRole('link', { name: /One/ })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: /Two/ })).toHaveAttribute('href', '#/two');
  goTo('#/two');
  expect(screen.getByText('Screen two')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Two/ })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: /One/ })).not.toHaveAttribute('aria-current');
});

it('shows each screen status from the report', () => {
  const store = renderApp();
  const badge = () => within(screen.getByRole('link', { name: /Two/ }));
  expect(badge().getByText('Not tested')).toBeInTheDocument();
  act(() => store.getState().setSection('two', { status: 'fail', summary: '', data: null }));
  expect(badge().getByText('Fail')).toBeInTheDocument();
});

it('skips to the content without changing screen', async () => {
  renderApp();
  goTo('#/two');
  await userEvent.tab();
  expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  expect(screen.getByRole('main')).toHaveFocus();
  expect(screen.getByText('Screen two')).toBeInTheDocument();
});

it('exports the collected sections and confirms the file name', async () => {
  const saveReport = vi.fn<SaveReport>(() => ok('report.json'));
  const store = renderApp({ saveReport });
  const section = { status: 'pass', summary: 'Fine', data: 1 } as const;
  act(() => store.getState().setSection('one', section));
  await userEvent.click(screen.getByRole('button', { name: 'Export report' }));
  expect(saveReport.mock.calls[0]?.[0]).toMatchObject({
    reportVersion: 1,
    sections: { one: section },
  });
  expect(screen.getByRole('status', { name: 'Export result' })).toHaveTextContent(
    'Saved report.json',
  );
});

it('explains a failed export', async () => {
  renderApp({ saveReport: () => err(appError('download-failed', 'Could not save')) });
  await userEvent.click(screen.getByRole('button', { name: 'Export report' }));
  expect(screen.getByText('Could not save')).toBeInTheDocument();
});
