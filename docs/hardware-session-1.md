# Hardware session 1: can the browser drive the controller?

This is the first of two short sessions with the real Hercules DJControl Inpulse 200 MK2. It
answers the question the whole architecture depends on: does Chrome expose all four USB audio
channels, so the speakers (1-2) and headphones (3-4) play independently?

Allow about 20 minutes.

## Before you start

- Chrome, Edge or Brave on a desktop or laptop.
- The controller plugged in by USB, with speakers on its master output and headphones in its
  headphone socket.
- Close other DJ software. It can hold the device exclusively.
- **Turn the speaker and headphone volume down** before the first test tone.

## Steps

```mermaid
flowchart LR
  A[Environment] --> B[Audio routing]
  B --> C[Latency]
  C --> D[MIDI monitor]
  D --> E[Controls]
  E --> F[Jog wheels]
  F --> G[LEDs]
  G --> H[Export report]
```

1. **Environment.** Open the Studio. Every required feature should show as available.
2. **Audio routing.** Choose the controller as the output and open it. Note the maximum channel
   count. Play each channel in turn and record where you hear it.
3. **Latency.** Run the loopback measurement three or more times with a microphone near a speaker.
4. **MIDI monitor.** Connect MIDI, move a few controls and check that messages appear. Download the
   recording at the end of the session.
5. **Controls.** Press every button and sweep every knob and fader end to end, on both decks, then
   again while holding Shift. Anything listed under "unknown messages" is useful, not a problem.
6. **Jog wheels.** Run the five-turn calibration on each deck.
7. **LEDs.** Try each LED and record whether it lit. Use the raw sender to explore the pads.
8. **Export report** and send back the report JSON and the MIDI recording.

## What the result decides

| Audio routing result                            | What happens next                                               |
| ----------------------------------------------- | --------------------------------------------------------------- |
| Four channels, speakers and headphones separate | Browser-only architecture confirmed; build continues as planned |
| Only two channels exposed                       | Try the other notes below, then fall back to split-mono cue     |
| Sound bleeds between the pairs                  | Investigate OS device settings before deciding                  |

### If only two channels appear

- **macOS:** open Audio MIDI Setup, select the controller and check its format lists 4 channels.
- **Windows:** the built-in driver may present two separate stereo devices. Check whether a second
  output for the controller appears in the device list, and note it in the report.
- Record the operating system and version in the notes field either way.
