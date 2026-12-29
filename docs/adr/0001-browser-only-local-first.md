# ADR 0001: Browser-only, local-first, Chromium first

- Status: accepted, pending the M0 hardware gates
- Date: 2026-12-29

## Context

MC-DJ should need no installer, account or backend. Modern Chromium offers Web MIDI, Web Audio
with AudioWorklet, WebAssembly, OPFS and the File System Access API, which together cover what a
DJ app needs. Safari has no Web MIDI.

## Decision

Build a static PWA for Chromium desktop browsers. All core features run locally. Cloud features,
if they ever arrive, are optional extras.

## Gates

The Hardware Diagnostic Studio must show, on a real Hercules DJControl Inpulse 200 MK2:

1. Every control arrives as MIDI and every LED can be lit.
2. Chrome exposes all four USB audio channels, so master (1-2) and cue (3-4) are independent.
3. Jog-to-sound latency is low enough to scratch.
4. Unplugging and replugging recovers without a reload.

## Consequences

- If gate 2 fails we fall back to split-mono cue, then a second output device. A native bridge is
  the last resort and would sit beside the web app, not replace it.
- Cross-origin isolation is mandatory (see ADR 0002), so every asset is self-hosted.
