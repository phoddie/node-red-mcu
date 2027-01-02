# Install

There are four parts to install: Node-RED, the Moddable SDK, the MCU plugin, and the MCU nodes.

## Node-RED

If you don't already have Node-RED, follow [Running Node-RED locally](https://nodered.org/docs/getting-started/local). Node-RED and the Moddable SDK must be on the same computer.

This documentation describes Node-RED 5, which requires Node.js 22.9 or later. Flows created with earlier versions of Node-RED are also supported.

## Moddable SDK

Follow [Moddable SDK – Getting Started](https://moddable.com/documentation/Moddable%20SDK%20-%20Getting%20Started) for your computer. Node-RED MCU Edition requires Moddable SDK 10.2.0 or later.

> **Note**: [xs-dev](https://github.com/HipsterBrown/xs-dev) is a command line tool that automates installing the Moddable SDK and the tools for each MCU.

Check your installation by building the `helloworld` example for the simulator.

```
cd $MODDABLE/examples/helloworld
mcconfig -d -m
```

To build for an MCU, also install the tools for it. This can wait until you [Run on a Device](./device.md).

| MCU | Setup |
| :--- | :--- |
| ESP32 | [Using the Moddable SDK with ESP32](https://moddable.com/documentation/devices/esp32) |
| ESP8266 | [Using the Moddable SDK with ESP8266](https://moddable.com/documentation/devices/esp8266) |
| Raspberry Pi Pico | [Using the Moddable SDK with Pico](https://moddable.com/documentation/devices/pico) |
| nRF52 | [Using the Moddable SDK with nRF52](https://moddable.com/documentation/devices/nrf52) |
| Zephyr boards | [Using the Moddable SDK with Zephyr](https://moddable.com/documentation/devices/zephyr) |

## MCU Plugin

The [MCU plugin](https://github.com/ralphwetzel/node-red-mcu-plugin) by Ralph Wetzel builds flows from the Node-RED editor. Install it in your Node-RED user directory, usually `~/.node-red`.

```
cd ~/.node-red
npm install @ralphwetzel/node-red-mcu-plugin
```

This also installs Node-RED MCU Edition.

The plugin uses the `MODDABLE` environment variable to find the Moddable SDK. It does not install the Moddable SDK. Start Node-RED from a shell where `MODDABLE` is defined. If it is not defined, the plugin reports an error in the Node-RED log and does not start. If Node-RED runs as a service, define `MODDABLE` in the Node-RED settings file as the plugin's [documentation](https://github.com/ralphwetzel/node-red-mcu-plugin#raspberry-pi-additional-preparation-steps) describes.

Restart Node-RED. Its log shows the versions found.

```
[info] Node-RED MCU Edition Runtime Version: #8c9f950
[info] Node-RED MCU Edition Plugin  Version: v1.6.0
[info] Moddable SDK Version: v10.2.0
```

## MCU Nodes

The MCU nodes give flows access to the hardware of the MCU: digital, analog, PWM, I²C, serial, NeoPixels, clocks, and sensors. Install them from the Node-RED editor.

1. From the Node-RED menu (top-right corner), select Manage palette
1. On the Install tab, search for [`@moddable-node-red/mcu`](https://www.npmjs.com/package/@moddable-node-red/mcu)
1. Select Install

Or install them from the command line.

```
cd ~/.node-red
npm install @moddable-node-red/mcu
```

The MCU nodes appear in the MCU section of the palette.

<img src="../images/palette-mcu.png" width="208" alt="MCU section of the Node-RED palette"/>

The Restart node ([`@moddable-node-red/mcu_restart`](https://www.npmjs.com/package/@moddable-node-red/mcu_restart)) and the OTA Update node ([`@moddable-node-red/ota-update`](https://www.npmjs.com/package/@moddable-node-red/ota-update)) are separate packages, installed the same way.

## Next

Build your [First Flow](./first-flow.md).
