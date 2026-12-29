import { err, type Result } from '@mc-dj/core';
import { fromThrown, type AudioError } from '../errors';
import { browserAudioContexts, browserWait } from '../output/audioContext.browser';
import { createContextOn } from '../output/createContext';
import { startContext } from '../output/startContext';
import { assembleRecording, type CaptureChunk } from './assembleRecording';
import { createClick } from './click';
import { estimateLoopbackDelay, type LoopbackEstimate, type LoopbackRecording } from './loopback';

/** Lets the input settle before the click is played. */
const LEAD_SECONDS = 0.3;
/** How long to listen for the click. Far beyond any latency that would be usable. */
const LISTEN_SECONDS = 1;

/** Copies the first input channel to the page, with the exact frame of each block. */
const CAPTURE_WORKLET = `registerProcessor('mc-dj-capture', class extends AudioWorkletProcessor {
  process([input]) {
    if (input[0]) this.port.postMessage({ frame: currentFrame, samples: input[0].slice() });
    return true;
  }
});`;

/** Which devices to measure. Both default to the system defaults. */
export interface LoopbackDevices {
  readonly outputId?: string;
  readonly inputId?: string;
}

/**
 * Plays a click, records it through a microphone or cable, and measures the round trip.
 *
 * Asks for microphone permission, so call it from a click handler. The voice-call processing
 * browsers apply by default is switched off, because echo cancellation exists precisely
 * to remove the sound this test listens for.
 */
export const measureBrowserLoopback = async ({ outputId, inputId }: LoopbackDevices = {}): Promise<
  Result<LoopbackEstimate, AudioError>
> => {
  let stream: MediaStream | undefined;
  let context: AudioContext | undefined;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        ...(inputId === undefined ? {} : { deviceId: { exact: inputId } }),
      },
    });
    const created = createContextOn(browserAudioContexts, outputId);
    if (!created.ok) return created;
    context = created.value;
    const started = await startContext(context, browserWait, outputId);
    if (!started.ok) return started;
    return estimateLoopbackDelay(await playAndCapture(context, stream));
  } catch (thrown) {
    return err(fromThrown(thrown, 'captureFailed', 'Could not run the loopback test'));
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    await context?.close();
  }
};

/** Plays and records in one context, so both ends of the measurement share a clock. */
const playAndCapture = async (
  context: AudioContext,
  stream: MediaStream,
): Promise<LoopbackRecording> => {
  const { sampleRate, destination } = context;
  const template = createClick(sampleRate);
  const moduleUrl = URL.createObjectURL(new Blob([CAPTURE_WORKLET], { type: 'text/javascript' }));
  try {
    await context.audioWorklet.addModule(moduleUrl);
  } finally {
    URL.revokeObjectURL(moduleUrl);
  }

  const chunks: CaptureChunk[] = [];
  const recorder = new AudioWorkletNode(context, 'mc-dj-capture');
  recorder.port.onmessage = ({ data }: MessageEvent<CaptureChunk>) => chunks.push(data);
  // The recorder outputs silence. It is connected only so that the browser keeps running it.
  context.createMediaStreamSource(stream).connect(recorder).connect(destination);

  const buffer = context.createBuffer(1, template.length, sampleRate);
  buffer.copyToChannel(template, 0);
  const click = new AudioBufferSourceNode(context, { buffer });
  click.connect(destination);

  const startFrame = Math.round(context.currentTime * sampleRate);
  const emittedAtSample = Math.round(LEAD_SECONDS * sampleRate);
  click.start((startFrame + emittedAtSample) / sampleRate);
  await browserWait((LEAD_SECONDS + LISTEN_SECONDS) * 1000);

  const length = Math.round((LEAD_SECONDS + LISTEN_SECONDS) * sampleRate);
  const recording = assembleRecording(chunks, startFrame, length);
  return { recording, sampleRate, template, emittedAtSample };
};
