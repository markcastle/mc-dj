import { useId, useState, type SubmitEvent } from 'react';
import { Button, Card } from '../../ui';
import { Cell, ScrollTable } from '../shared/ScrollTable';
import { fieldClass, TextField } from '../shared/TextField';
import type { RawSend } from './LedBench';
import { parseRawMessage, type RawFields } from './parseRawMessage';

const boxes = [
  { label: 'Status', hint: '96 is a note on channel 7' },
  { label: 'Number', hint: '00 to 7F' },
  { label: 'Value', hint: '7F is full on, 00 is off' },
] as const;

const replaceAt = (fields: RawFields, index: number, text: string): RawFields => [
  index === 0 ? text : fields[0],
  index === 1 ? text : fields[1],
  index === 2 ? text : fields[2],
];

export interface RawSenderProps {
  readonly sends: readonly RawSend[];
  readonly canSend: boolean;
  readonly onSend: (bytes: Uint8Array) => void;
  readonly onNote: (sequence: number, note: string) => void;
}

/** Sends any three bytes, for finding lights that the profile does not know about. */
export function RawSender({ sends, canSend, onSend, onNote }: RawSenderProps) {
  const id = useId();
  const [fields, setFields] = useState<RawFields>(['96', '00', '7F']);
  const [problem, setProblem] = useState('');

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const message = parseRawMessage(fields);
    setProblem(message.ok ? '' : message.error.message);
    if (message.ok) onSend(message.value);
  };

  return (
    <Card
      title="Send your own message"
      description="For finding lights that are not listed above, such as the pads. Pads on deck A are probably 96 00 to 96 03, and on deck B 97 00 to 97 03."
    >
      <form onSubmit={submit} noValidate>
        <div className="flex flex-wrap items-start gap-4">
          {boxes.map(({ label, hint }, index) => (
            <div key={label} className="w-44">
              <label htmlFor={`${id}-${label}`} className="block text-sm font-medium">
                {label} (hex)
              </label>
              <input
                id={`${id}-${label}`}
                value={fields[index]}
                maxLength={2}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={problem !== ''}
                aria-describedby={`${id}-${label}-hint ${id}-problem`}
                onChange={(event) => setFields(replaceAt(fields, index, event.target.value))}
                className={`${fieldClass} mt-1 font-mono uppercase`}
              />
              <p id={`${id}-${label}-hint`} className="mt-1 text-xs text-muted">
                {hint}
              </p>
            </div>
          ))}
          <Button type="submit" variant="primary" disabled={!canSend} className="mt-6">
            Send
          </Button>
        </div>
        <p id={`${id}-problem`} role="alert" className="mt-2 text-sm text-bad">
          {problem}
        </p>
      </form>
      {sends.length > 0 && (
        <div className="mt-4">
          <ScrollTable
            caption="Messages typed by hand, newest first"
            columns={['Bytes', 'Result', 'What happened?']}
          >
            {sends.toReversed().map(({ sequence, hex, problem: failure, note }) => (
              <tr key={sequence}>
                <Cell mono>{hex}</Cell>
                <Cell>{failure ?? 'Sent'}</Cell>
                <Cell>
                  <TextField
                    aria-label={`What happened after ${hex}, message ${sequence}`}
                    placeholder="For example: pad 1 on deck A turned blue"
                    value={note}
                    onChange={(text) => onNote(sequence, text)}
                  />
                </Cell>
              </tr>
            ))}
          </ScrollTable>
        </div>
      )}
    </Card>
  );
}
