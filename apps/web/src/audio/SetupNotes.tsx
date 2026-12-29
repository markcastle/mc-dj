import { useId } from 'react';
import { Card } from '../ui';
import { useAudioStore } from './audioStore';

/** Free text for anything the browser cannot detect. It goes into the report as typed. */
export function SetupNotes() {
  const notes = useAudioStore((state) => state.notes);
  const setNotes = useAudioStore((state) => state.setNotes);
  const fieldId = useId();
  return (
    <Card title="Your setup" description="Optional. This is saved in the report.">
      <label htmlFor={fieldId} className="text-sm font-medium">
        Operating system and notes
      </label>
      <textarea
        id={fieldId}
        rows={3}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="For example: Windows 11, Hercules driver installed, powered speakers on the master output"
        className="mt-2 block w-full rounded-lg border border-line bg-surface p-3 text-sm placeholder:text-muted"
      />
    </Card>
  );
}
