# Controller mapping guide

A controller profile is a data file that tells MC-DJ what a controller sends and what it means. Adding a controller means writing data, not code.

This guide is for anyone writing or correcting a profile. No MIDI knowledge is assumed.

## How a movement becomes an event

```mermaid
flowchart LR
  C[Controller] -->|"91 07 7F"| D[ProfileDecoder]
  P[Profile] -->|compileProfile| D
  D -->|"deckA.play pressed"| E[ControlEvent]
  D -->|null| U[Unknown message]
  E --> A[App and Studio]
  U --> S[Studio's unknown list]
```

A controller sends short messages of three bytes. `91 07 7F` reads as follows:

| Byte | Meaning                                                                                                                      |
| ---- | ---------------------------------------------------------------------------------------------------------------------------- |
| `91` | `9` is a note (a button), `1` is the channel. `B` instead of `9` is a control change (CC), used by knobs, faders and wheels. |
| `07` | Which button or knob on that channel.                                                                                        |
| `7F` | The value, from `00` to `7F`. For a button, zero means released.                                                             |

The decoder looks up the first two bytes in the profile and returns a `ControlEvent`. The rest of the app never sees MIDI.

## An annotated example

Real profiles are plain JSON or typed objects. The comments here are only for explanation, and the hexadecimal numbers must be written in decimal in JSON.

```ts
{
  schemaVersion: 1,
  id: 'my-controller',
  name: 'My Controller',

  // Regular expression source, matched against the MIDI device name.
  match: { namePattern: 'My Controller' },

  // While Shift is held, channel 1 messages arrive on channel 4.
  shiftChannels: [{ from: 1, to: 4 }],

  // Sent once after connecting. This one asks for all knob positions.
  init: [[0xb0, 0x7f, 0x7f]],

  controls: [
    {
      id: 'deckA.play',
      type: 'button',
      deck: 'A',
      in: [1, 0x07], // [channel, note], channels count from zero
      led: { note: 0x07, on: 0x7f, off: 0x00 },
      verified: false,
    },
  ],

  // Control id to app action id.
  bindings: { 'deckA.play': 'deckA.play' },
}
```

Most MIDI tools count channels from 1. Profiles count from 0, so "channel 2" in such a tool is `1` here.

## Control types

| Type         | Use it for                      | Fields                                                       |
| ------------ | ------------------------------- | ------------------------------------------------------------ |
| `button`     | Anything that clicks            | `in`, optional `led`                                         |
| `absolute`   | Knobs and faders with 128 steps | `in`                                                         |
| `absolute14` | High-resolution faders          | `msb`, `lsb`                                                 |
| `relative`   | Endless encoders                | `in`                                                         |
| `jog`        | One surface of a jog wheel      | `surface`, `in`, `encoding`, `ticksPerRev`, optional `touch` |
| `pad`        | One performance pad             | `index`, `in`, `modes`                                       |

Every control also has an `id`, and may have a `deck` (`A` or `B`) and a `verified` flag.

Some details:

- **Wheels and encoders** send movement, not position. `1` is one step clockwise and `127` is one step anticlockwise.
- **A jog wheel with two surfaces** is two controls, one for `top` and one for `edge`. The touch sensor belongs to the top.
- **A pad** sends a different note in each mode. `in` is the base note, and `modes` gives the offset for each mode. With `in: [6, 1]` and `modes: { hotCue: 0, roll: 16 }`, note 17 is the second pad in roll mode.

## How Shift works

On the controllers described so far, Shift moves a whole channel: Play is on channel 1, and Shift with Play is on channel 4. `shiftChannels` states that rule once for the profile, so no control has to repeat it.

The event has the same `controlId`, with `shift: true`.

A channel with no rule has no Shift layer. The draft Hercules profile has no rule for the pad channels because their Shift behaviour is not known yet.

If a controller moves single buttons to unrelated notes, this rule cannot describe it. The schema would need a per-control address, which should be added when such a controller turns up.

## How 14-bit controls work

One MIDI value has only 128 steps, which is too coarse for tempo. A high-resolution fader sends two messages per movement: a coarse half (`msb`) and a fine half (`lsb`), giving 16,384 steps.

- The decoder waits for both halves, so there is no jump between them. Either half may come first.
- If one half is sent twice in a row, the last known value of the other is used. The fader does not freeze.
- Until both halves have been seen, no event is produced. If a tempo fader stays untested in the Studio while its raw messages do appear, the controller is probably not sending the half the profile expects.

## What `verified: false` means

It means the entry is an informed guess that nobody has confirmed on the real hardware. It still works like any other control. The flag tells people, and the Studio, not to rely on it yet.

Set it to `true` only after testing that control on the exact model the profile is for. The draft Inpulse 200 profile uses facts about the original model, so everything in it is unverified for the MK2.

## From a Studio report to a finished profile

1. **Connect** the controller and start with the closest existing profile.
2. **Move everything.** A control passes when all its movements have been seen:

   | Control        | Needed to pass                  |
   | -------------- | ------------------------------- |
   | Button         | Press and release               |
   | Knob or fader  | Both ends of its travel         |
   | Encoder or jog | Both directions                 |
   | Touch sensor   | Touch and let go                |
   | Pad            | Press and release in every mode |

3. **Check that the names match.** Coverage shows that a known address sent something. Only you can see that pressing Play lit up Play and not Cue.
4. **Work through the unknown list.** Each entry is an address the profile does not describe. Move one control at a time to find its owner, then add it.
5. **Repeat with Shift held.** Coverage notes whether a control was seen with Shift, but does not require it.
6. **Calibrate the jogs.** Mark the wheel, turn it a known number of whole turns and copy the result to `ticksPerRev`. Several turns give a better result than one.
7. **Check the lights** by switching each one on and off.
8. **Update the profile**: correct the addresses, and set `verified: true` on what you confirmed. Leave the rest as `false`.
9. **Run the tests.** Every built-in profile has a test that passes it through `parseProfile`.

## When a profile is rejected

`parseProfile` lists every problem it finds and where it is:

- `controls[0].in[0]: Too big` means the first control has a channel above 15.
- `Controls "one" and "two" both use CC 5 on channel 1` means one of the addresses is wrong. The Shift layer is included in this check.
- `Binding "ghost" does not name a control in this profile` is usually a spelling mistake.

Misspelt field names are rejected too, so a typing mistake cannot silently switch something off.

## Where the code is

| Path                            | Contents                                 |
| ------------------------------- | ---------------------------------------- |
| `packages/midi/src/profile`     | Schema, checks, decoder and LED messages |
| `packages/midi/src/profiles`    | Built-in profiles                        |
| `packages/midi/src/diagnostics` | Coverage tracking and jog calibration    |
