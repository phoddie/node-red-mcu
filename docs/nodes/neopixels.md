# NeoPixels Node

The Neopixels node drives a string of NeoPixel or WS2812 LEDs. It is in the [`@moddable-node-red/mcu`](https://www.npmjs.com/package/@moddable-node-red/mcu) package and appears in the MCU section of the palette.

The node is based on the [Raspberry Pi NeoPixels node](https://flows.nodered.org/node/node-red-node-pi-neopixel) and accepts the same messages.

## Neopixels

<img class="node" src="../images/nodes/mcu-neopixels.png" width="130" alt="neopixels node"/>

The node has several modes. By default it draws a bar using the configured foreground and background colors. It can also display a needle (single pixel) type gauge, and shift a pixel in at the start or end of the strip.

| Input | | |
| :--- | :--- | :--- |
| `payload` | number | Length of the bar or position of the needle, as a number of pixels or a percentage of the total length |
| `payload` | string | See the table below |
| `colorNames` | array | HTML color names for several pixels. The array may be sparse to set only some pixels |
| `colors` | array | RGB color values (`0xRRGGBB`) for several pixels. The array may be sparse to set only some pixels |
| `start` | number | The first pixel for `colorNames` and `colors`. Defaults to the first pixel |
| `brightness` | number | Brightness, from 0 to 100 |

| String payload | |
| :--- | :--- |
| *html color* | Sets the background color |
| *html color,length* | Sets the foreground color and the length |
| *r,g,b* | In bar and needle modes, fills the strip. In shift modes, adds a pixel |
| *n,r,g,b* | In bar and needle modes, sets the *nth* pixel |
| *x,y,r,g,b* | In bar and needle modes, sets pixels *x* to *y* |

Pixels are numbered from 1. Here is a [list](https://html-color-codes.info/color-names/) of HTML color names.

"Wipe Time" is the delay between pixels as they change. With 0, they change at once.

- [X] Set number of LEDs in string
- [X] All modes
- [X] Wipe time
- [X] Pixel order
- [X] Brightness
- [X] Select any pin for output
- [X] Foreground and background colors

Implemented using [Neopixel driver](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/neopixel) from Moddable SDK which supports ESP32 family and Raspberry Pi Pico.

The MCU implementation of the Neopixels node calls `done()` after processing each message so that Complete nodes may be used. This is useful for chaining animations. The full Node-RED Neopixel node does not call `done()`.

If the `pin` is left blank, the global instance `lights` is used if available.

If the [rpi-neopixels](https://github.com/node-red/node-red-nodes/tree/master/hardware/neopixel) node is used in flows, it is translated to a Neopixels node.
