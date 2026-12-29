import { expect, it } from 'vitest';
import { createReportStore } from './reportStore';
import type { ReportSection } from './types';

const section = (summary: string): ReportSection => ({ status: 'pass', summary, data: null });

it('adds, replaces and clears sections', () => {
  const store = createReportStore();
  store.getState().setSection('midi', section('first'));
  store.getState().setSection('audio', section('audio'));
  store.getState().setSection('midi', section('second'));
  expect(store.getState().sections).toEqual({ midi: section('second'), audio: section('audio') });
  store.getState().clear();
  expect(store.getState().sections).toEqual({});
});

it('keeps stores independent', () => {
  const one = createReportStore();
  one.getState().setSection('midi', section('one'));
  expect(createReportStore().getState().sections).toEqual({});
});
