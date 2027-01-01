# 
Node-RED MCU Edition
Copyright 2022-2026, Moddable Tech, Inc. All rights reserved.<br>
Peter Hoddie<br>
Updated December 31, 2026<br>

<img src="./assets/node-red-mcu-logo.png" width=200 height=200/>

## Introduction
Node-RED MCU Edition implements the Node-RED runtime so efficiently that it can run on resource-constrained microcontrollers (MCUs). [Node-RED](https://nodered.org/) is a popular visual environment that describes itself as "a programming tool for wiring together hardware devices, APIs and online services in new and interesting ways."

Node-RED is built on Node.js and, consequently, runs where Node.js does: desktop computers and single-board computers like the Raspberry Pi. Because Node-RED depends on Node.js, it cannot run where Node cannot, notably the low-cost MCUs found in many IoT products and popular in the maker community.

But, these MCUs are able to run the same standard JavaScript language used by Node-RED thanks to the XS JavaScript engine in the [Moddable SDK](https://github.com/Moddable-OpenSource/moddable). Node-RED MCU Edition converts flows created in the Node-RED editor to JavaScript that is compiled into firmware for the MCU. The [ECMA-419](https://419.ecma-international.org) standard, the ECMAScript® Embedded Systems API Specification, is used for I/O including hardware and networking.

<img src="./docs/images/editor-mcu-panel.png" width=760/>

- Create flows in the Node-RED editor. Build and install them right from the editor with the [MCU plugin](https://github.com/ralphwetzel/node-red-mcu-plugin)
- Use the Node-RED core nodes, including MQTT, HTTP, WebSocket, TCP, UDP, and files
- Access device hardware with nodes for digital, analog, PWM, I²C, serial, NeoPixels, Bluetooth LE, sensors, and real-time clocks
- Run on ESP32, ESP8266, Raspberry Pi Pico, nRF52, and Gecko Series 2 MCUs, on boards supported by the Moddable SDK's Zephyr port, and on computers in the Moddable SDK simulator
- Requires no changes to Node-RED

## Documentation
Read extensive documentation at [moddable.com/noderedmcu](https://www.moddable.com/noderedmcu/). (The documentation source is in the [`docs`](./docs) directory.)

| | |
| :--- | :--- |
| [Getting Started](https://www.moddable.com/noderedmcu/getting-started/) | Install, build your first flow, and run it on a device |
| [User Guide](https://www.moddable.com/noderedmcu/guide/) | Everything you need to know about running flows on an MCU |
| [Nodes](https://www.moddable.com/noderedmcu/nodes/) | Supported nodes and their features |
| [Hardware](https://www.moddable.com/noderedmcu/hardware/) | Supported hardware: microcontrollers, boards, sensors, and clocks |
| [Internals](https://www.moddable.com/noderedmcu/internals/) | How Node-RED MCU Edition works, how to create new nodes, and how to test |

## Getting Started
Node-RED MCU Edition requires the Moddable SDK 10.5.0 (or later). The behaviors described in the documentation are those of Node-RED 5. Flows created with earlier versions of Node-RED are also supported.

1. Install [Node-RED](https://nodered.org/docs/getting-started/local) and the [Moddable SDK](https://github.com/Moddable-OpenSource/moddable/blob/public/documentation/Moddable%20SDK%20-%20Getting%20Started.md)
1. Install the MCU plugin in your Node-RED user directory

	```
	cd ~/.node-red
	npm install @ralphwetzel/node-red-mcu-plugin
	```
1. Restart Node-RED, open the MCU panel in the editor's sidebar, select the flows to run on the MCU, and select Build

See [Getting Started](https://www.moddable.com/noderedmcu/getting-started/) for the details.

## How to Help
- Give it a try. Share what you find – what works and what doesn't
- Help improve the documentation
- Tell your friends

Please open an issue or submit a pull request on this repository on GitHub.
