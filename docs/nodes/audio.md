# Audio Node

The Audio Out node plays audio through the audio output of the MCU. It is in the [`@moddable-node-red/audioout`](https://www.npmjs.com/package/@moddable-node-red/audioout) package.

## Audio Out

<img class="node" src="../images/nodes/audioout.png" width="130" alt="audioout node"/>

Plays audio from local resources, plays a sequence of tones, and streams audio from WAVE, audio/L16, and SBC streams.

| Input | | |
| :--- | :--- | :--- |
| `wave` | string | HTTP URL to an uncompressed 16-bit WAVE file or audio stream with an audio/L16 MIME type |
| `sbc` | string | HTTP URL to SBC compressed audio stream (single channel only) |
| `resource` | string | Name of Resource containing audio (`.maud` is added if needed) |
| `tones` | array | Tones to play. Each entry is a two element array of frequency and duration in milliseconds |
| `samples` | Uint8Array or Buffer | Audio samples, in the audio output's format |
| `flush` | any | When present, any pending audio is cancelled |
| `volume` | number | 1.0 is full volume, 0 is silent |

Only one of `wave`, `sbc`, `resource`, `samples`, and `tones` may be used in each message. Complete nodes are triggered when playback finishes.

- [X] WAVE, audio/l16, and SBC streams over HTTP
- [X] Audio from resources and buffers
- [X] Sequences of tones

Implemented using the Moddable SDK's [AudioOut](https://moddable.com/documentation/pins/audioout) class.

Each Audio Out node plays on its own stream, mixed with the others. The host sets the number of streams. Starting playback of audio flushes the currently playing audio on that stream.

When running in full Node-RED, the node is a placeholder and does not play audio.
