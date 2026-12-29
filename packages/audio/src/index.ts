export type { AudioError, AudioErrorKind } from './errors';

export * from './output/strategy';
export { listAudioOutputs } from './output/devices';
export type { AudioOutputDevice, AudioOutputList, MediaDeviceLike } from './output/devices';
export { listBrowserAudioOutputs } from './output/devices.browser';
export { RoutingProbe } from './output/RoutingProbe';
export type {
  ChannelPair,
  OutputLatency,
  ProbeInfo,
  RoutingProbeDeps,
} from './output/RoutingProbe';
export { createBrowserRoutingProbe } from './output/routingProbe.browser';
export { toneFrequency } from './output/toneVoice';
export type * from './output/webAudio';

export { summariseSamples } from './latency/stats';
export type { SampleSummary } from './latency/stats';
export { createClick } from './latency/click';
export { DEFAULT_MIN_CONFIDENCE, estimateLoopbackDelay } from './latency/loopback';
export type { LoopbackEstimate, LoopbackOptions, LoopbackRecording } from './latency/loopback';
export { measureBrowserLoopback } from './latency/loopback.browser';
export type { LoopbackDevices } from './latency/loopback.browser';
