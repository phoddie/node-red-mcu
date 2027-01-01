# Audio Out MCU
Copyright 2022, Moddable Tech, Inc. All rights reserved.<br>
Peter Hoddie<br>
Updated December 5, 2022<br>

## Overview
The Audio Out node uses the Moddable SDK's [AudioOut](https://github.com/Moddable-OpenSource/moddable/blob/public/documentation/pins/audioout.md) class to play back various audio sources. Audio sources include:

- WAVE streams over HTTP
- audio/l16 streams over HTTP
- SBC compressed audio streams over HTTP
- Audio stored in `Resource`
- Audio stored in a `Buffer`
- Sequences of tones
