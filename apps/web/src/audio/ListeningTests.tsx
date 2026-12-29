import { useId, type ReactNode } from 'react';
import { Button, Card } from '../ui';
import type { RoutingResult } from './audioStore';
import {
  buildListeningTests,
  HEARD_AT_OPTIONS,
  type HeardAt,
  type ListeningTest,
  type ListeningTestId,
} from './listeningTests';
import { Notice } from './Notice';

interface TestRowProps {
  readonly test: ListeningTest;
  readonly isPlaying: boolean;
  readonly canPlay: boolean;
  /** Answers are accepted only once the sound has been played. */
  readonly canAnswer: boolean;
  readonly answer: HeardAt | undefined;
  readonly onToggle: () => void;
  readonly onAnswer: (heardAt: HeardAt) => void;
}

function TestRow(props: TestRowProps) {
  const { test, isPlaying, canPlay, canAnswer, answer, onToggle, onAnswer } = props;
  const groupName = useId();
  const action = isPlaying ? 'Stop' : 'Play';
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 py-3">
      <div className="flex w-64 items-center gap-4">
        <Button
          variant={isPlaying ? 'primary' : 'secondary'}
          aria-label={`${action} ${test.label}`}
          disabled={!canPlay}
          onClick={onToggle}
          className="w-20"
        >
          {action}
        </Button>
        <div>
          <p className="text-sm font-medium">{test.label}</p>
          <p className="text-xs text-muted">{isPlaying ? `Playing ${test.pitch}` : test.pitch}</p>
        </div>
      </div>
      <div
        role="radiogroup"
        aria-label={`Where did you hear ${test.label}?`}
        className="flex flex-wrap gap-2"
      >
        {HEARD_AT_OPTIONS.map(({ value, label }) => (
          <label
            key={value}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm transition-colors hover:border-muted has-checked:border-accent has-checked:bg-accent/10 has-disabled:cursor-not-allowed has-disabled:text-muted has-disabled:opacity-60 has-disabled:hover:border-line"
          >
            <input
              type="radio"
              name={groupName}
              checked={answer === value}
              disabled={!canAnswer}
              onChange={() => onAnswer(value)}
              className="size-4 accent-accent"
            />
            {label}
          </label>
        ))}
      </div>
    </li>
  );
}

export interface ListeningTestsProps {
  readonly routing: RoutingResult;
  readonly playing: ListeningTestId | null;
  readonly canPlay: boolean;
  /** Shown above the tests, to explain why they cannot be played. */
  readonly problem?: ReactNode;
  readonly onToggle: (test: ListeningTest) => void;
  readonly onAnswer: (id: ListeningTestId, heardAt: HeardAt) => void;
  readonly onClear: () => void;
}

/** Step 3: play each sound and record where it came out. */
export function ListeningTests(props: ListeningTestsProps) {
  const { routing, playing, canPlay, problem, onToggle, onAnswer, onClear } = props;
  const { info, answers, played } = routing;
  return (
    <Card
      title="3. Listen"
      description="Play each sound to unlock its answers, then record where you heard it. Go by what you hear, not what you expect."
    >
      <div className="space-y-4">
        <Notice tone="warning" title="Turn the volume down before the first tone">
          Turn down the headphone and master volume on the controller and take the headphones off
          your ears. Then play a tone and bring the volume up slowly. The tones do not stop by
          themselves.
        </Notice>
        {problem}
        <ul className="divide-y divide-line">
          {buildListeningTests(info.activeChannelCount).map((test) => (
            <TestRow
              key={test.id}
              test={test}
              isPlaying={playing === test.id}
              canPlay={canPlay}
              canAnswer={played.includes(test.id)}
              answer={answers[test.id]}
              onToggle={() => onToggle(test)}
              onAnswer={(heardAt) => onAnswer(test.id, heardAt)}
            />
          ))}
        </ul>
        <Button disabled={Object.keys(answers).length === 0} onClick={onClear}>
          Clear answers
        </Button>
      </div>
    </Card>
  );
}
