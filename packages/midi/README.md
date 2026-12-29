# @mc-dj/midi

This package is how MC-DJ talks to a DJ controller. It finds the controllers that are plugged in, passes on every button press and fader move, sends messages back to light the LEDs, and gives you the tools to see what is going on when something looks wrong.

It knows nothing about audio or the user interface.

## How it fits together

```mermaid
flowchart LR
  controller[Controller] <-->|USB MIDI| transport[Transport]
  transport -->|raw messages| monitor[Monitor]
  transport -->|raw messages| profile[Profile decoder]
  monitor --> app[App]
  profile --> app
  app -->|LED messages| transport
```

| Folder          | What it does                                            |
| --------------- | ------------------------------------------------------- |
| `src/transport` | Connects to hardware through the browser's Web MIDI API |
| `src/monitor`   | Describes, counts, remembers and records raw messages   |
| `src/profile`   | Turns raw messages into named controls                  |
| `src/testing`   | A fake MIDI system for tests                            |

`src/types.ts` defines `MidiTransport`, the interface everything above the hardware depends on.

## Using the transport

```ts
const transport = createBrowserMidiTransport();

// Call this from a click, because the browser may ask for permission.
const connected = await transport.connect();
if (!connected.ok) {
  showError(connected.error.message);
  return;
}

for (const device of transport.devices()) {
  transport.onMessage(device.id, ({ bytes, timeMs }) => {
    console.log(timeMs, formatHex(bytes));
  });
}

const sent = transport.send(deviceId, Uint8Array.of(0x91, 0x07, 0x7f));
if (!sent.ok) showError(sent.error.message);
```

Things worth knowing:

- **Controllers already plugged in are not announced.** Read `devices()` after connecting, then use `onDeviceChange` for later changes.
- **`connected` can fire twice for one controller.** Browsers announce its input and output separately. Each time, you get the latest description, so wait for `hasOutput` before lighting LEDs.
- **Listeners survive a replug.** Subscribe to a device id once. If the cable is pulled and put back, messages start flowing again.
- **Device ids come from the controller's name and manufacturer**, for example `Hercules/DJControl Inpulse 200 MK2`. A second identical controller gets `#2` on the end. If both are unplugged, the first one back may take the first id, because nothing in Web MIDI reliably tells them apart.

## Testing without a controller

`FakeMidiAccess` stands in for the browser. Give it to the real transport, and your test runs the same code as the app.

```ts
const midi = new FakeMidiAccess();
const controller = midi.plug({ name: 'DJControl Inpulse 200 MK2', manufacturer: 'Hercules' });
const transport = new WebMidiTransport(midi.requestAccess);
await transport.connect();

controller.receive([0x91, 0x07, 0x7f], 1200); // press a button at 1200 ms
controller.sent; // every message the app sent, for checking LEDs
controller.unplug();
controller.replug();
```

To test the unhappy paths, use `midi.failAccess()` before connecting (the person pressed "Block"), `midi.failAccess(new TypeError())` (no Web MIDI in this browser), or `controller.failSends()`.

## Recordings

A recording is a text file with one message per line:

```json
{"t":1200.5,"b":[145,7,127]}
{"t":1310.2,"b":[145,7,0]}
```

- `t` is when the message arrived, in milliseconds. Only the gaps between times mean anything, because the clock starts when the page loads.
- `b` is the message, as decimal bytes from 0 to 255.

`serialiseRecording` writes this format and `parseRecording` reads it. Blank lines are ignored. If a line is wrong, the error tells you which one. Recordings made on real hardware become test fixtures, so CI can replay them without a controller.

## Controller profiles

See [`docs/mapping-guide.md`](../../docs/mapping-guide.md) for how a controller's messages are mapped to named controls.
