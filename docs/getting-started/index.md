# Getting Started

Node-RED MCU Edition runs Node-RED flows on microcontrollers (MCUs).

[Node-RED](https://nodered.org) is a popular visual environment that describes itself as "a programming tool for wiring together hardware devices, APIs and online services in new and interesting ways." It is built on Node.js, so it runs where Node.js does: desktop computers and single-board computers like the Raspberry Pi. It cannot run on the low-cost MCUs found in many IoT products and popular in the maker community.

Node-RED MCU Edition changes that. It is a new implementation of the Node-RED runtime optimized for MCUs. It uses the XS JavaScript engine in the [Moddable SDK](https://github.com/Moddable-OpenSource/moddable) and the [ECMA-419](https://419.ecma-international.org) standard for I/O. A typical target is an ESP32, with about 280&nbsp;KB of free RAM and a 160&nbsp;MHz CPU.

## How It Works

You create flows in the Node-RED editor on your computer, as usual. The MCU plugin adds an MCU panel to the editor. Its Build button converts your flows to JavaScript, compiles them with the Moddable SDK, and installs them on the MCU, all in one step.

<img src="../images/editor-mcu-panel.png" width="760" alt="The Node-RED editor with the MCU panel"/>

Once installed, Node-RED MCU Edition runs flows run on the MCU on their own, without a computer or Node-RED. If the MCU is connected to your computer, the Node-RED editor shows the output of Debug nodes and the status of nodes, and the buttons of Inject nodes work.

## What You Need

- A computer running macOS, Windows, or Linux
- [Node-RED](https://nodered.org/docs/getting-started/local)
- The [Moddable SDK](https://moddable.com/documentation/Moddable%20SDK%20-%20Getting%20Started), 10.2.0 or later
- The [MCU plugin](https://github.com/ralphwetzel/node-red-mcu-plugin) for Node-RED

MCU hardware is optional to start because the Moddable SDK simulator can run many flows on macOS and Linux.

## What Is Supported

Most Node-RED core nodes are supported, along with a large suite nodes for the hardware of the MCU. [Nodes](../nodes/index.md) lists each node and its features.

Flows run on ESP32, ESP8266, Raspberry Pi Pico, nRF52, and Gecko Series 2 MCUs, and on boards supported by the Moddable SDK's Zephyr port. [Hardware](../hardware/index.md) has the details.

Some features of Node-RED are impractical on an MCU because they depend on features only available on a computer. [Differences from Node-RED](../guide/differences.md) explains what to expect.

## Next

1. [Install](./install.md) the software
1. Build your [First Flow](./first-flow.md) in the simulator
1. [Run on a Device](./device.md)
