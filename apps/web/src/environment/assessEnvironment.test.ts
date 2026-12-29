import { describe, expect, it } from 'vitest';
import { assessEnvironment, toReportSection } from './assessEnvironment';
import { detectEnvironment } from './detectEnvironment';
import { capableGlobals } from './testGlobals';
import type { PermissionAnswers } from './types';

const notAsked: PermissionAnswers = { midi: 'prompt', microphone: 'unavailable' };
const capable = detectEnvironment(capableGlobals());

describe('assessEnvironment', () => {
  it('is ready when permissions simply have not been asked for', () => {
    expect(assessEnvironment(capable, notAsked)).toMatchObject({ status: 'pass', title: 'Ready' });
  });

  it('warns about missing optional features and blocked permissions', () => {
    const facts = detectEnvironment(capableGlobals({ navigator: { gpu: undefined } }));
    expect(assessEnvironment(facts, { midi: 'denied', microphone: 'denied' })).toEqual({
      status: 'warn',
      title: 'Ready with warnings',
      summary:
        "Not available: WebGPU. Blocked: MIDI and microphone access. Allow it in the browser's site settings.",
    });
  });

  it('suggests another browser when a required feature is missing', () => {
    const facts = detectEnvironment(
      capableGlobals({ navigator: { requestMIDIAccess: undefined } }),
    );
    const verdict = assessEnvironment(facts, notAsked);
    expect(verdict).toMatchObject({ status: 'fail', title: 'Not supported' });
    expect(verdict.summary).toMatch(/^Missing: Web MIDI\. Use an up-to-date Chrome/);
  });

  it('blames the page before the browser when it is badly served', () => {
    const facts = detectEnvironment(capableGlobals({ window: { crossOriginIsolated: false } }));
    expect(assessEnvironment(facts, notAsked).summary).toMatch(/Fix how this page is served/);
  });
});

it('records the evidence in the report section', () => {
  expect(toReportSection(capable, notAsked)).toEqual({
    status: 'pass',
    summary: 'Ready. This browser has everything needed.',
    data: {
      browser: { name: 'Google Chrome', version: '150' },
      os: 'Windows',
      userAgent: 'test agent',
      secureContext: true,
      crossOriginIsolated: true,
      features: {
        webMidi: true,
        audioWorklet: true,
        setSinkId: true,
        sharedArrayBuffer: true,
        opfs: true,
        fileSystemAccess: true,
        webGpu: true,
        wakeLock: true,
      },
      permissions: notAsked,
    },
  });
});
