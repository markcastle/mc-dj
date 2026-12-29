import type { ReactNode } from 'react';
import { PageHeader } from '../../ui';
import { useMidiReport } from '../report/useMidiReport';
import { ConnectionCard } from './ConnectionCard';

export interface MidiScreenProps {
  readonly title: string;
  readonly summary: string;
  readonly children: ReactNode;
}

/** The frame around each MIDI screen: heading, shared connection, then the screen itself. */
export function MidiScreen({ title, summary, children }: MidiScreenProps) {
  useMidiReport();
  return (
    <div className="space-y-6">
      <PageHeader title={title} summary={summary} />
      <ConnectionCard />
      {children}
    </div>
  );
}
