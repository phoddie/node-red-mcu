# Using the Moddable SDK

Node-RED MCU Edition is a [Moddable SDK](https://github.com/Moddable-OpenSource/moddable) project. The Moddable SDK provides the JavaScript engine, the modules, and the build tools. No knowledge of the Moddable SDK is needed to run flows. It helps to know where to look when you write Function nodes, add a board, or track down a problem.

## What It Provides

- **XS** is the JavaScript engine. It implements the same JavaScript language as Node.js and browsers, in a fraction of the memory
- **ECMA-419** is the standard for JavaScript APIs on embedded systems. The Moddable SDK implements it for I/O, networking, sensors, displays, and storage. Nearly all the MCU nodes are implemented with ECMA-419
- **Tools** build the firmware (`mcconfig`), install mods (`mcrun`), simulate devices (`mcsim`), and debug (`xsbug`)

What it does not provide is Node.js. There is no `require`, no npm at runtime, and none of the Node.js built-in modules. See [Function Node](./function.md).

## Guides

The Moddable SDK [Guides](https://moddable.com/guides/) are short, task-oriented examples. They are the fastest way to learn how to do something in a Function node.

| Topic | Guides |
| :--- | :--- |
| Basics | [Binary Data](https://moddable.com/guides/binary/index), [Logging](https://moddable.com/guides/logging/index), [Time](https://moddable.com/guides/time/index), [Time Callbacks](https://moddable.com/guides/callbacks/index) |
| JavaScript | [Optimizing Embedded JavaScript](https://moddable.com/guides/jsoptimization/index), [Implementing ECMA-419 Modules](https://moddable.com/guides/implement419/index) |
| Network | [Wi-Fi](https://moddable.com/guides/wifi/index), [TLS](https://moddable.com/guides/tls/index), [HTTP](https://moddable.com/guides/http/index), [HTTP server](https://moddable.com/guides/httpserver/index), [MQTT](https://moddable.com/guides/mqtt/index), [WebSocket](https://moddable.com/guides/websocket/index), [DNS](https://moddable.com/guides/dns/index) |
| Storage | [Files](https://moddable.com/guides/files/index), [Key-Value Storage](https://moddable.com/guides/key-value/index) |

## Devices

Each MCU family has a page with setup instructions for macOS, Windows, and Linux, the list of supported boards, and troubleshooting. The name of a board on these pages, e.g. `esp32/moddable_six`, is the platform to build for.

| MCU | |
| :--- | :--- |
| ESP32 | [Using the Moddable SDK with ESP32](https://moddable.com/documentation/devices/esp32) |
| ESP8266 | [Using the Moddable SDK with ESP8266](https://moddable.com/documentation/devices/esp8266) |
| Raspberry Pi Pico | [Using the Moddable SDK with Pico](https://moddable.com/documentation/devices/pico) |
| nRF52 | [Using the Moddable SDK with nRF52](https://moddable.com/documentation/devices/nrf52) |
| Zephyr | [Using the Moddable SDK with Zephyr](https://moddable.com/documentation/devices/zephyr) |

## xsbug

`xsbug` is the JavaScript debugger of the Moddable SDK. Debug builds connect to it. You can use `xsbug` to debug your Function nodes. Its log shows the output of Debug nodes and messages from the runtime, including errors that don't reach the Node-RED editor. Its instruments show the memory use of flows in real time.

When using the MCU plugin, the plugin sits between the MCU and `xsbug` so that the  Node-RED editor receives Debug and status messages.

- [xsbug](https://moddable.com/documentation/xs/xsbug)

## Manifests

A manifest is a JSON file that tells the build what to include: modules, data, and configuration. Node-RED MCU Edition builds the manifest for your flows. You may need to add to it, for example to include a TLS certificate or a module for a Function node. Flows can do that with a `moddable_manifest` [Comment node](../internals/manifests.md).

- [Manifest](https://moddable.com/documentation/tools/manifest)

## Memory

An MCU has a fixed amount of memory. The amount of memory available to flows is set by the creation parameters of the JavaScript virtual machine. [Memory](./memory.md) explains how to measure the memory flows use and how to change the creation parameters if your flows run out of memory.

## Documentation

- [Getting Started](https://moddable.com/documentation/Moddable%20SDK%20-%20Getting%20Started)
- [Documentation overview](https://moddable.com/documentation/readme)
- [Tools](https://moddable.com/documentation/tools/tools), for the options of `mcconfig` and `mcrun`
- [ECMA-419](https://419.ecma-international.org), the specification
