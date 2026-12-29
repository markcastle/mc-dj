// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ServicesContext, useServices } from './ServicesContext';
import type { StudioServices } from './types';

function Probe() {
  return <p>{String(useServices().now())}</p>;
}

it('provides the services to components', () => {
  const services = { now: () => 42 } as unknown as StudioServices;
  render(
    <ServicesContext value={services}>
      <Probe />
    </ServicesContext>,
  );
  expect(screen.getByText('42')).toBeInTheDocument();
});

it('throws when no provider is present', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => render(<Probe />)).toThrow(/ServicesContext/);
  quiet.mockRestore();
});

import { createTestServices } from './testServices';

it('builds test services with a working fake MIDI bench and safe audio defaults', async () => {
  const { services, midiAccess } = createTestServices({ now: () => 7 });
  midiAccess.plug({ name: 'Test Controller' });
  expect((await services.midi.connect()).ok).toBe(true);
  expect(services.midi.devices()).toHaveLength(1);
  expect(services.now()).toBe(7);
  expect((await services.listAudioOutputs()).ok).toBe(false);
  expect((await services.measureLoopback()).ok).toBe(false);
  expect(await services.unlockDeviceLabels()).toBe(false);
  expect(() => services.createRoutingProbe()).toThrow(/createRoutingProbe/);
  expect(createTestServices().services.now()).toBe(0);
});
