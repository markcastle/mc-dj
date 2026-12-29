import type { DeckId } from '@mc-dj/core';
import type { CompiledProfile, MidiDevice } from '@mc-dj/midi';
import type { ReportSection } from '../../report';
import type { ChecklistSnapshot } from '../controls/ControlChecklist';
import { CALIBRATION_TURNS, DECKS, type JogDeckState, type JogSnapshot } from '../jog/JogBench';
import { ledControlIds, type LedSnapshot } from '../leds/LedBench';
import type { TrafficSnapshot } from '../monitor/MessageMonitor';
import type { ConnectionState } from '../session/MidiSession';

/** Rounds to three decimals: finer than a browser clock, and short enough to read. */
const round = (value: number): number => Math.round(value * 1000) / 1000;

const deviceFacts = ({ name, manufacturer, hasInput, hasOutput }: MidiDevice) => ({
  name,
  manufacturer,
  hasInput,
  hasOutput,
});

/** The MIDI monitor's section: which device, how many messages, how fast and how late. */
export const monitorSection = (
  connection: ConnectionState,
  device: MidiDevice | null,
  traffic: TrafficSnapshot,
): ReportSection | undefined => {
  if (connection.phase === 'failed') {
    const { kind, message } = connection.error;
    return { status: 'fail', summary: message, data: { error: kind } };
  }
  if (connection.phase !== 'connected') return undefined;
  if (!device) {
    return { status: 'unknown', summary: 'No MIDI device is plugged in.', data: { device: null } };
  }
  const { messageCount, peakPerSecond, delay } = traffic;
  return {
    status: messageCount > 0 ? 'pass' : 'unknown',
    summary:
      messageCount > 0
        ? `Received ${messageCount} messages from ${device.name}.`
        : `${device.name} is connected but has not sent anything yet.`,
    data: {
      device: deviceFacts(device),
      messageCount,
      peakMessagesPerSecond: round(peakPerSecond),
      handlerDelayMs: delay && {
        min: round(delay.min),
        median: round(delay.median),
        p95: round(delay.p95),
        max: round(delay.max),
        samples: delay.samples,
      },
    },
  };
};

const checklistStatus = ({ coverage, unknown, remarks }: ChecklistSnapshot) => {
  const untouched = coverage.controls.every(({ status }) => status === 'untested');
  if (untouched && unknown.length === 0 && remarks === '') return 'unknown';
  const complete = coverage.passed === coverage.total;
  return complete && unknown.length === 0 && remarks === '' ? 'pass' : 'warn';
};

/**
 * The checklist's section. Besides the coverage it lists every address the controller used
 * with the values it sent, which is what the final profile will be written from.
 */
export const controlsSection = (
  { profile }: CompiledProfile,
  device: MidiDevice | null,
  checklist: ChecklistSnapshot,
): ReportSection | undefined => {
  if (!device) return undefined;
  const { coverage, unknown, addresses, remarks } = checklist;
  return {
    status: checklistStatus(checklist),
    summary: `${coverage.passed} of ${coverage.total} controls passed. ${unknown.length} unknown addresses.`,
    data: {
      device: deviceFacts(device),
      profile: profile.id,
      passed: coverage.passed,
      total: coverage.total,
      progress: round(coverage.progress),
      controls: coverage.controls.map((control) => ({ ...control })),
      unknown: unknown.map(({ status, channel, number, count, minValue, maxValue, ...rest }) => ({
        status,
        channel,
        number,
        count,
        minValue,
        maxValue,
        examples: rest.examples,
        note: rest.note,
      })),
      addresses: addresses.map(({ status, number, count, minValue, maxValue, ...rest }) => ({
        controlId: rest.controlId,
        status,
        number,
        count,
        minValue,
        maxValue,
        examples: rest.examples,
      })),
      remarks,
    },
  };
};

/** True when a deck needs nothing more: measured clockwise, with a working touch sensor. */
const jogPassed = (jog: JogDeckState): boolean =>
  jog.phase === 'done' && jog.topTicks > 0 && jog.touchOnSeen && jog.touchOffSeen;

/** The `ticksPerRev` the profile has now, for comparing with what was measured. */
export const profileTicksPerRev = ({ profile }: CompiledProfile, deck: DeckId): number | null => {
  const jog = profile.controls.find(
    (control) => control.type === 'jog' && control.surface === 'top' && control.deck === deck,
  );
  return jog?.type === 'jog' ? jog.ticksPerRev : null;
};

/** The jog wheels' section, with the measured numbers for each deck. */
export const jogSection = (
  compiled: CompiledProfile,
  device: MidiDevice | null,
  jogs: JogSnapshot,
): ReportSection | undefined => {
  if (!device) return undefined;
  const passed = DECKS.filter((deck) => jogPassed(jogs[deck]));
  const tried = DECKS.filter((deck) => ['done', 'failed'].includes(jogs[deck].phase));
  const measured = DECKS.filter((deck) => jogs[deck].calibration);
  return {
    status: tried.length === 0 ? 'unknown' : passed.length === DECKS.length ? 'pass' : 'warn',
    summary: `${measured.length} of ${DECKS.length} jog wheels measured. ${passed.length} passed.`,
    data: {
      device: deviceFacts(device),
      turns: CALIBRATION_TURNS,
      decks: Object.fromEntries(
        DECKS.map((deck) => {
          const { phase, topTicks, edgeTicks, touchOnSeen, touchOffSeen, ...rest } = jogs[deck];
          return [
            deck,
            {
              phase,
              ticksPerRev: rest.calibration && round(rest.calibration.ticksPerRev),
              peakTicksPerSecond: rest.calibration && round(rest.calibration.peakTicksPerSecond),
              maxTicksPerMessage: rest.calibration && rest.calibration.maxTicksPerMessage,
              profileTicksPerRev: profileTicksPerRev(compiled, deck),
              topTicks,
              edgeTicks,
              touchOnSeen,
              touchOffSeen,
              problem: rest.problem,
            },
          ];
        }),
      ),
    },
  };
};

/** The LEDs' section: what the person saw for each light, and every message typed by hand. */
export const ledsSection = (
  compiled: CompiledProfile,
  device: MidiDevice | null,
  { verdicts, rawSends }: LedSnapshot,
): ReportSection | undefined => {
  if (!device) return undefined;
  const ids = ledControlIds(compiled);
  const count = (verdict: 'lit' | 'dark') =>
    ids.filter((id) => verdicts.get(id) === verdict).length;
  const [lit, dark] = [count('lit'), count('dark')];
  const untouched = lit + dark + rawSends.length === 0;
  return {
    status: untouched ? 'unknown' : lit === ids.length ? 'pass' : 'warn',
    summary: `${lit} of ${ids.length} lights lit correctly. ${dark} did not.`,
    data: {
      device: deviceFacts(device),
      verdicts: Object.fromEntries(ids.map((id) => [id, verdicts.get(id) ?? 'untested'])),
      rawMessages: rawSends.map(({ hex, note, problem }) => ({ hex, note, problem })),
    },
  };
};
