import type { ReportSection } from '../report';
import type { AudioState } from './audioStore';
import { buildListeningTests } from './listeningTests';
import { looksLikeController } from './outputs';
import { assessRouting } from './routingVerdict';

/** Builds the audio routing section of the report, or `undefined` while there is nothing to say. */
export const toRoutingReport = ({
  routing,
  failure,
  notes,
}: Pick<AudioState, 'routing' | 'failure' | 'notes'>): ReportSection | undefined => {
  const trimmedNotes = notes.trim();
  const error = failure && {
    device: failure.device.label,
    kind: failure.error.kind,
    message: failure.error.message,
  };
  if (!routing) {
    if (!error && trimmedNotes === '') return undefined;
    return {
      status: 'unknown',
      summary: error
        ? `"${error.device}" could not be tested. ${error.message}`
        : 'No audio output has been tested yet.',
      data: { error, notes: trimmedNotes },
    };
  }

  const { device, info, measuredOutputLatencyMs, played, answers } = routing;
  const verdict = assessRouting({ channelCount: info.activeChannelCount, answers });
  return {
    status: verdict.status,
    summary: `${verdict.title} on "${device.label}". ${verdict.reason}`,
    data: {
      device: { label: device.label, looksLikeController: looksLikeController(device.label) },
      probe: { ...info },
      measuredOutputLatencyMs,
      played,
      // Every test the output offers is listed, with null where there is no answer.
      answers: Object.fromEntries(
        buildListeningTests(info.activeChannelCount).map(({ id }) => [id, answers[id] ?? null]),
      ),
      verdict: { ...verdict },
      error,
      notes: trimmedNotes,
    },
  };
};
