import type { ReportSection } from '../report';
import type { EnvironmentCheck, EnvironmentFacts, PermissionAnswers } from './types';

/** The overall answer to "can I use this browser?". */
export interface Verdict {
  readonly status: 'pass' | 'warn' | 'fail';
  readonly title: 'Ready' | 'Ready with warnings' | 'Not supported';
  readonly summary: string;
}

const permissionNames = { midi: 'MIDI', microphone: 'microphone' } as const;

const labelsWith = (checks: readonly EnvironmentCheck[], status: EnvironmentCheck['status']) =>
  checks.filter((check) => check.status === status).map((check) => check.label);

const blockedPermissions = ({ midi, microphone }: PermissionAnswers): string[] => [
  ...(midi === 'denied' ? [permissionNames.midi] : []),
  ...(microphone === 'denied' ? [permissionNames.microphone] : []),
];

/**
 * Weighs up the facts.
 *
 * A blocked permission is a warning, not a failure, because the user can allow it again. A
 * permission that has not been asked for yet is normal and does not count against the browser.
 */
export const assessEnvironment = (
  facts: EnvironmentFacts,
  permissions: PermissionAnswers,
): Verdict => {
  const pageChecks = [facts.secureContext, facts.crossOriginIsolated];
  const missing = labelsWith([...pageChecks, ...facts.features], 'fail');
  if (missing.length > 0) {
    // A badly served page hides features the browser does have, so blame the page first.
    const advice = pageChecks.some((check) => !check.available)
      ? 'Fix how this page is served first, as that can hide browser features.'
      : 'Use an up-to-date Chrome or Edge on a desktop or laptop.';
    return {
      status: 'fail',
      title: 'Not supported',
      summary: `Missing: ${missing.join(', ')}. ${advice}`,
    };
  }

  const absent = labelsWith(facts.features, 'warn');
  const blocked = blockedPermissions(permissions);
  const warnings = [
    ...(absent.length > 0 ? [`Not available: ${absent.join(', ')}.`] : []),
    ...(blocked.length > 0
      ? [`Blocked: ${blocked.join(' and ')} access. Allow it in the browser's site settings.`]
      : []),
  ];
  return warnings.length > 0
    ? { status: 'warn', title: 'Ready with warnings', summary: warnings.join(' ') }
    : {
        status: 'pass',
        title: 'Ready',
        summary: 'This browser has everything needed.',
      };
};

/** Turns the findings into this screen's section of the diagnostic report. */
export const toReportSection = (
  facts: EnvironmentFacts,
  permissions: PermissionAnswers,
): ReportSection => {
  const { status, title, summary } = assessEnvironment(facts, permissions);
  return {
    status,
    summary: `${title}. ${summary}`,
    data: {
      browser: { ...facts.browser },
      os: facts.os,
      userAgent: facts.userAgent,
      secureContext: facts.secureContext.available,
      crossOriginIsolated: facts.crossOriginIsolated.available,
      features: Object.fromEntries(facts.features.map(({ id, available }) => [id, available])),
      permissions: { ...permissions },
    },
  };
};
