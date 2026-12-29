# @mc-dj/audio

Finds out what your sound card can really do in a browser, and how late the sound arrives.

## Why this package exists

A DJ needs two independent outputs: the **master** that the room hears, and the **cue** that only the DJ hears in headphones. The Hercules DJControl Inpulse 200 MK2 has a four-channel sound card for this. Channels 1-2 feed the speakers and channels 3-4 feed the headphones.

What we do not know yet is whether Chrome exposes all four channels. This package answers that question, both by asking the browser and by letting you listen. It also measures latency, because a jog wheel that responds late feels broken.

## How the probe works

Each output channel has its own merger input, so a tone sent to input N can only come out of channel N.

```mermaid
flowchart LR
  osc[Oscillator<br/>one pitch per channel] --> gain[Gain<br/>20 ms fades]
  gain -->|input 0| merger[ChannelMerger]
  gain -.->|input 1| merger
  gain -.->|input 2| merger
  gain -.->|input 3| merger
  subgraph destination [Destination: explicit count, discrete]
    c1[Channel 1]
    c2[Channel 2]
    c3[Channel 3]
    c4[Channel 4]
  end
  merger --> c1
  merger --> c2
  merger --> c3
  merger --> c4
  c1 & c2 --> master([Master 1-2: speakers])
  c3 & c4 --> cue([Cue 3-4: headphones])
```

The solid line into the merger is the tone that is playing. The dotted lines are the other inputs it could use. Each tone gets its own oscillator and gain, which are discarded when it ends.

The destination is set to "discrete" so that the browser does not mistake four channels for a surround layout and mix them together.

## The three strategies

| Channels reported | Strategy       | What the DJ gets                                   |
| ----------------- | -------------- | -------------------------------------------------- |
| 4 or more         | `quad`         | Stereo master and a separate stereo cue            |
| 2 or 3            | `splitMono`    | Mono master in the left ear, mono cue in the right |
| 1                 | `stereoMaster` | Master only, with no private cue                   |

The strategy is based on what the browser reports. Always confirm `quad` by ear: a driver can report four channels and still route them unexpectedly.

## Using the probe

Call `open` from a click handler. Browsers do not start audio until the user has interacted with the page.

```ts
import { createBrowserRoutingProbe, listBrowserAudioOutputs } from '@mc-dj/audio';

const outputs = await listBrowserAudioOutputs();
if (outputs.ok && outputs.value.labelsHidden) {
  // Names are withheld until a media permission is granted. Offer to ask for it.
}

const probe = createBrowserRoutingProbe();
const opened = await probe.open(chosenDeviceId); // omit the id for the default output
if (!opened.ok) {
  showMessage(opened.error.message);
} else {
  showStrategy(opened.value.strategy);
  probe.playTone(2); // hardware channel 3: should be heard in the left headphone only
  probe.playPair('cue'); // channels 3 and 4 together
  probe.stop();
}
await probe.close();
```

Things worth knowing:

- Channel indexes start at 0, so index 2 is hardware channel 3.
- Starting a tone stops the previous one. They never overlap.
- `outputLatencyMs` is `null` until the browser has measured it. Call `probe.latency()` while a tone is playing to get a reading.
- If the chosen output is missing, Chrome quietly plays through the default one instead. The probe checks for this and returns `outputFailed`, so you never test the wrong device by accident.
- Expected failures are returned as a `Result` and never thrown. Switch on `error.kind`.

## Measuring latency

`measureBrowserLoopback({ outputId, inputId })` plays a short click, records it through a microphone or cable, and finds it in the recording. It asks for microphone permission.

The result is the **whole round trip**: output delay, input delay and the time sound takes to cross the air (about 3 ms per metre). The output delay alone is smaller, so do not present this number as output latency.

`summariseSamples` turns repeated measurements, of audio or of MIDI handling, into a median and a 95th percentile.

## Where things live

| Folder         | What it holds                                                        |
| -------------- | -------------------------------------------------------------------- |
| `src/output/`  | Listing outputs, choosing a strategy, and the routing probe          |
| `src/latency/` | Statistics, the test click, and finding that click in a recording    |
| `*.browser.ts` | Thin adapters that touch real browser APIs. Unit tests exclude these |

## Not verified until run on real hardware

The unit tests use fakes. They prove our logic, not the behaviour of Chrome or the controller. Still to be checked:

- Whether Chrome reports `maxChannelCount` of 4 for the Inpulse 200 MK2, on each operating system.
- Whether channels 1-2 really reach the speakers and 3-4 the headphones, with no mixing between them.
- Whether choosing the controller by device id gives its own channel count and sample rate.
- What happens when the controller is unplugged while a tone plays. The next `playTone` should fail with `outputFailed`, but the tone already playing may jump to the default output, such as the laptop speakers.
- Whether the fades are free of clicks to the ear, and whether the test level is comfortable in headphones.
- Whether `outputLatency` is meaningful for this device. Chrome rounds it, more coarsely without microphone permission.
- The whole browser side of the loopback test: the capture worklet, whether the browser honours switching off echo cancellation, noise suppression and gain control, and whether the 0.5 confidence threshold suits real speakers and microphones. A strict content security policy must allow `blob:` scripts for the worklet to load.
