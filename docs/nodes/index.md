# Nodes

Node-RED MCU Edition implements most of the Node-RED core nodes, and adds nodes for the hardware of the MCU.

## Reading the Lists

Each node has a list of its features. Implemented features are checked.

- [X] An implemented feature
- [ ] A feature that is not implemented

Where practical, `nodered2mcu` reports an error when building flows that use a feature that isn't implemented, rather than building a flow that behaves differently from Node-RED. Most unchecked features are reported this way.

What each node does is documented by Node-RED, in the Help tab of the editor's sidebar. FlowFuse's [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/) documentation has more detail and examples, and the core nodes here link to it. These pages describe what is different on the MCU.

## Node-RED Nodes

| Section | Nodes |
| :--- | :--- |
| [Common](./common.md) | [Inject](./common.md#inject), [Debug](./common.md#debug), [Complete](./common.md#complete), [Catch](./common.md#catch), [Status](./common.md#status), [Link In](./common.md#link-in), [Link Call](./common.md#link-call), [Link Out](./common.md#link-out), [Comment](./common.md#comment), [Junction](./common.md#junction) |
| [Function](./function.md) | [Function](./function.md#function), [Switch](./function.md#switch), [Change](./function.md#change), [Range](./function.md#range), [Template](./function.md#template), [Delay](./function.md#delay), [Trigger](./function.md#trigger), [Filter](./function.md#filter) |
| [Network](./network.md) | [MQTT In](./network.md#mqtt-in), [MQTT Out](./network.md#mqtt-out), [HTTP In](./network.md#http-in), [HTTP Response](./network.md#http-response), [HTTP Request](./network.md#http-request), [WebSocket In](./network.md#websocket-in), [WebSocket Out](./network.md#websocket-out), [TCP In](./network.md#tcp-in), [TCP Out](./network.md#tcp-out), [UDP In](./network.md#udp-in), [UDP Out](./network.md#udp-out), [OpenWeatherMap](./network.md#openweathermap) |
| [Sequence](./sequence.md) | [Split](./sequence.md#split), [Join](./sequence.md#join), [Sort](./sequence.md#sort), [Batch](./sequence.md#batch) |
| [Parser](./parser.md) | [CSV](./parser.md#csv), [HTML](./parser.md#html), [JSON](./parser.md#json), [XML](./parser.md#xml), [YAML](./parser.md#yaml) |
| [Storage](./storage.md) | [File Write](./storage.md#file-write), [File Read](./storage.md#file-read) |
| [Dashboard](./dashboard.md) | Button, Dropdown, Switch, Slider, Numeric, Text input, Colour picker, Text, Gauge, Chart, Notification, Template |
| [Library](./library.md) | [Random](./library.md#random), [Display Property](./library.md#display-property), [Raspberry Pi nodes](./library.md#raspberry-pi-nodes) |

Not implemented: Exec, TCP Request, Watch, and subflows.

## MCU Nodes

Nodes for the hardware of the MCU. Most are in the [`@moddable-node-red/mcu`](https://www.npmjs.com/package/@moddable-node-red/mcu) package and appear in the MCU section of the Node-RED editor's palette.

<img src="../images/palette-mcu.png" width="208" alt="MCU section of the Node-RED palette"/>

| Section | Nodes |
| :--- | :--- |
| [I/O](./io.md) | [Digital In](./io.md#digital-in), [Digital Out](./io.md#digital-out), [PWM Out](./io.md#pwm-out), [Analog](./io.md#analog), [Pulse Width](./io.md#pulse-width), [Pulse Count](./io.md#pulse-count), [I²C In](./io.md#i2c-in), [I²C Out](./io.md#i2c-out) |
| [Serial](./serial.md) | Serial In, Serial Out, Serial Request, Serial Control |
| [Bluetooth LE](./ble.md) | BLE Scanner, BLE Device, BLE In, BLE Out |
| [Sensors](./sensors.md) | [Sensor](./sensors.md#sensor), [DS18B20](./sensors.md#ds18b20) |
| [Clock](./clock.md) | Clock |
| [NeoPixels](./neopixels.md) | Neopixels |
| [Audio](./audio.md) | Audio Out |
| [OTA Update](./ota-update.md) | [OTA Update](./ota-update.md#ota-update), [Restart](./ota-update.md#restart) |
| [Third-Party](./third-party.md) | Nodes from the community |

## Other Nodes

Nodes not listed here may still run. A node written for Node-RED that does not depend on Node.js can run with the [Compatibility Node](../internals/creating-nodes.md#compatibility-node). To write a node for the MCU, see [Creating Nodes](../internals/creating-nodes.md).
