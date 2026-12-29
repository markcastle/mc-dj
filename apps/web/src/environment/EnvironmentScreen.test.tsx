// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { createReportStore, ReportStoreContext } from '../report';
import { EnvironmentScreen } from './EnvironmentScreen';
import { capableGlobals, permissionsAnswering } from './testGlobals';
import type { EnvironmentGlobals } from './types';

const renderScreen = (globals: EnvironmentGlobals) => {
  const store = createReportStore();
  const view = render(
    <ReportStoreContext value={store}>
      <EnvironmentScreen globals={globals} />
    </ReportStoreContext>,
  );
  return { store, ...view };
};

it('shows a ready verdict and the facts, and writes its report section', async () => {
  const { store } = renderScreen(capableGlobals());
  expect(await screen.findByText('Ready')).toBeInTheDocument();
  const computer = screen.getByRole('region', { name: 'This computer' });
  expect(within(computer).getByText('Google Chrome')).toBeInTheDocument();
  const features = screen.getByRole('region', { name: 'Browser features' });
  expect(within(features).getAllByText('Available')).toHaveLength(8);
  expect(store.getState().sections).toHaveProperty('environment.status', 'pass');
});

it('stays undecided and writes nothing until permissions are known', () => {
  const pending = { query: () => new Promise<never>(() => undefined) };
  const { store } = renderScreen(capableGlobals({ navigator: { permissions: pending } }));
  expect(screen.getByRole('status')).toHaveTextContent('Checking this browser');
  expect(screen.getAllByText('Running')).toHaveLength(3);
  expect(store.getState().sections).toEqual({});
});

it('warns when a permission is blocked', async () => {
  renderScreen(capableGlobals({ navigator: { permissions: permissionsAnswering('denied') } }));
  expect(await screen.findByText('Ready with warnings')).toBeInTheDocument();
  expect(screen.getAllByText('Blocked')).toHaveLength(2);
});

it('says so when the browser is not supported', async () => {
  const { store } = renderScreen(capableGlobals({ window: { AudioContext: undefined } }));
  expect(await screen.findByText('Not supported')).toBeInTheDocument();
  expect(screen.getAllByText('Missing')).toHaveLength(2);
  expect(store.getState().sections).toHaveProperty('environment.status', 'fail');
});

it('ignores a permission answer that arrives after it has gone', async () => {
  let answer: (value: { state: string }) => void = () => undefined;
  const reply = new Promise<{ state: string }>((resolve) => {
    answer = resolve;
  });
  const { store, unmount } = renderScreen(
    capableGlobals({ navigator: { permissions: { query: () => reply } } }),
  );
  unmount();
  answer({ state: 'granted' });
  await reply;
  await waitFor(() => expect(store.getState().sections).toEqual({}));
});
