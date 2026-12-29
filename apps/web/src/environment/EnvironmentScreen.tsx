import { useMemo } from 'react';
import { useReportSection } from '../report';
import { Card, DataList, DataRow, PageHeader, StatusBadge } from '../ui';
import { assessEnvironment, toReportSection } from './assessEnvironment';
import { detectEnvironment } from './detectEnvironment';
import { browserGlobals } from './environment.browser';
import { PermissionsCard } from './PermissionsCard';
import type { EnvironmentCheck, EnvironmentGlobals } from './types';
import { usePermissions } from './usePermissions';
import { VerdictBanner } from './VerdictBanner';

/** The registry id of this screen, and the key of its section in the report. */
export const ENVIRONMENT_ID = 'environment';

function CheckRow({ check }: { readonly check: EnvironmentCheck }) {
  return (
    <DataRow
      label={check.label}
      hint={check.why}
      value={
        <StatusBadge status={check.status} label={check.available ? 'Available' : 'Missing'} />
      }
    />
  );
}

export interface EnvironmentScreenProps {
  /** The browser to inspect. Tests pass a fake one. */
  readonly globals?: EnvironmentGlobals;
}

/** Shows whether this browser can run MC-DJ, and records the findings in the report. */
export function EnvironmentScreen({ globals = browserGlobals }: EnvironmentScreenProps) {
  const facts = useMemo(() => detectEnvironment(globals), [globals]);
  const permissions = usePermissions(globals.navigator.permissions);
  const section = useMemo(
    () => permissions && toReportSection(facts, permissions),
    [facts, permissions],
  );
  useReportSection(ENVIRONMENT_ID, section);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Environment"
        summary="Checks that this browser has what is needed to run your controller and play sound."
      />
      <VerdictBanner verdict={permissions && assessEnvironment(facts, permissions)} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card title="Browser features" description="Found by looking, not by running a test.">
          <DataList>
            {facts.features.map((check) => (
              <CheckRow key={check.id} check={check} />
            ))}
          </DataList>
        </Card>
        <div className="space-y-6">
          <Card title="This computer">
            <DataList>
              <DataRow label="Browser" value={facts.browser.name} />
              <DataRow label="Version" value={facts.browser.version} />
              <DataRow label="Operating system" value={facts.os} />
            </DataList>
          </Card>
          <Card title="This page" description="Set by the address and the web server.">
            <DataList>
              <CheckRow check={facts.secureContext} />
              <CheckRow check={facts.crossOriginIsolated} />
            </DataList>
          </Card>
          <PermissionsCard answers={permissions} />
        </div>
      </div>
    </div>
  );
}
