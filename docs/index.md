---
layout: home

hero:
  name: Node-RED MCU Edition
  text: Run Node-RED flows on microcontrollers
  tagline: Build flows in the Node-RED editor. Run them on ESP32, Raspberry Pi Pico, Zephyr, and many more.
  image:
    src: /logo.png
    alt: Node-RED MCU Edition
  actions:
    - theme: brand
      text: Get Started
      link: /getting-started/
    - theme: alt
      text: Supported Nodes
      link: /nodes/
    - theme: alt
      text: Supported Hardware
      link: /hardware/

features:
  - title: The Node-RED you know
    details: Use the Node-RED editor, the core nodes, and your existing flows. Deploy to your microcontroller straight from the editor.
  - title: Optimized for small devices
    details: Flows are compiled to JavaScript, so they start fast and run in limited memory.
  - title: Hardware support built-in
    details: Nodes for networking, digital, analog, PWM, I²C, serial, NeoPixels, and Bluetooth LE. Drivers for dozens of sensors.
---

## Built on the Moddable&nbsp;SDK

Node-RED is built on Node.js, so it runs where Node.js does: computers like the Raspberry Pi. Node-RED MCU Edition is built on the [Moddable&nbsp;SDK](https://github.com/Moddable-OpenSource/moddable), which brings standard, modern JavaScript to low-cost microcontrollers.

The Moddable&nbsp;SDK provides the JavaScript engine, the APIs for hardware and networking, the tools that build flows into firmware, a simulator, and a debugger. Flows run where the Moddable&nbsp;SDK does: ESP32, ESP8266, Raspberry Pi Pico, nRF52, Gecko Series 2, and boards supported by Zephyr. [Using the Moddable&nbsp;SDK](./guide/moddable-sdk.md) introduces what you need to know to use Node-RED MCU Edition.

## Standard JavaScript

Node-RED on your computer is implemented in JavaScript, so you can easily add your own JavaScript to your flows using the Function node. The same is true on a microcontroller thanks to [XS](https://moddable.com/documentation/readme#xs-javascript-engine), the JavaScript engine of the Moddable&nbsp;SDK. XS squeezes the latest JavaScript language standard into micorontrollers while achieving better than 99% [conformance](https://moddable.com/documentation/xs/XS%20Conformance).

The language is the same one used by Node.js and web browsers. Use the JavaScript you already know.

## ECMA-419 Standard

[ECMA-419](https://419.ecma-international.org), the ECMAScript® Embedded Systems API Specification, standardizes JavaScript APIs for embedded systems. The APIs are designed to be efficient on resource-constrained microcontrollers. Node-RED MCU Edition uses them for I/O, networking, Bluetooth LE, storage, sensors, and clocks.

ECMA-419 APIs are the same on every microcontroller, so the nodes are too. Drivers for [sensors](./hardware/sensors.md) and [clocks](./hardware/clocks.md) work on all of them without changes. The [MCU nodes](./nodes/index.md#mcu-nodes) bring these APIs to your flows.
