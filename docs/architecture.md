# Architecture

MC-DJ is a pnpm workspace. Each package has one job, and only the web app is allowed to wire
packages together. ESLint enforces these boundaries, so a wrong import fails CI.

```mermaid
flowchart TD
  web[apps/web<br/>React UI, composition root, Diagnostic Studio]
  midi[packages/midi<br/>transport, profiles, diagnostics]
  audio[packages/audio<br/>output probe, latency]
  core[packages/core<br/>Result, typed errors, shared types]

  web --> midi
  web --> audio
  web --> core
  midi --> core
  audio --> core
```

| Package          | Responsibility                                              | May import |
| ---------------- | ----------------------------------------------------------- | ---------- |
| `packages/core`  | `Result`, typed errors, shared domain types                 | nothing    |
| `packages/midi`  | Web MIDI transport, controller profiles, MIDI diagnostics   | core       |
| `packages/audio` | Audio output probing and latency measurement (engine later) | core       |
| `apps/web`       | UI, stores, composition root                                | all        |

`packages/library` (music library) and `packages/visuals` (waveforms) join in later milestones.

## Conventions

- **Expected failures are values.** Functions that can fail for a reason the caller should handle
  return `Result<T, AppError>`. Exceptions mean a bug.
- **Browser globals stay at the edge.** Logic takes its dependencies as parameters. Files that
  touch `navigator` or `window` directly are thin adapters named `*.browser.ts`.
- **Hardware is testable without hardware.** MIDI recordings captured in the Studio are replayed
  as fixtures; audio graphs are tested against fakes.

See the [decision records](adr/) for why things are the way they are.
