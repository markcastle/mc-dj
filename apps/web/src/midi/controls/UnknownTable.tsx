import { hexAndDecimal } from '../monitor/describeMessage';
import { Cell, ScrollTable } from '../shared/ScrollTable';
import { TextField } from '../shared/TextField';
import type { UnknownRow } from './ControlChecklist';

const typeName = (status: number): string => {
  const family = status & 0xf0;
  if (family === 0x90) return 'Note';
  if (family === 0xb0) return 'Control change';
  return family === 0xe0 ? 'Pitch bend' : 'Other';
};

const range = ({ minValue, maxValue }: UnknownRow): string => {
  if (minValue === null || maxValue === null) return '-';
  return minValue === maxValue ? String(minValue) : `${minValue} to ${maxValue}`;
};

export interface UnknownTableProps {
  readonly rows: readonly UnknownRow[];
  readonly onNote: (key: string, note: string) => void;
}

/** Messages the profile does not describe, each with room to say which control sent it. */
export function UnknownTable({ rows, onNote }: UnknownTableProps) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted">None so far.</p>;
  }
  return (
    <ScrollTable
      caption="Unknown messages"
      columns={['Status', 'Type', 'Channel', 'Number', 'Values', 'Count', 'What did you touch?']}
    >
      {rows.map((row) => {
        const number = row.number === null ? '-' : hexAndDecimal(row.number);
        const status = row.status.toString(16).toUpperCase();
        return (
          <tr key={row.key}>
            <Cell mono>{status}</Cell>
            <Cell>{typeName(row.status)}</Cell>
            <Cell mono>
              {row.channel === null ? (
                '-'
              ) : (
                <>
                  {row.channel + 1} <span className="text-muted">(profile {row.channel})</span>
                </>
              )}
            </Cell>
            <Cell mono>{number}</Cell>
            <Cell mono>{range(row)}</Cell>
            <Cell mono>{row.count}</Cell>
            <Cell>
              <TextField
                aria-label={`What sent status ${status}, number ${number}`}
                placeholder="For example: Deck A Loop button"
                value={row.note}
                onChange={(note) => onNote(row.key, note)}
              />
            </Cell>
          </tr>
        );
      })}
    </ScrollTable>
  );
}
