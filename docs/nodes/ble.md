# Bluetooth LE Nodes

The BLE Scanner, BLE Device, BLE In, and BLE Out nodes make the MCU a Bluetooth LE central. It scans for peripherals, connects to them, and reads, writes, and subscribes to their characteristics.

BLE Client support is based on [node-red-contrib-noble-bluetooth](https://github.com/clausbroch/node-red-contrib-noble-bluetooth). Install the nodes into the Node-RED editor, then configure and wire them as usual.

The runtime implementation uses the [ECMA-419 GAP and GATT Clients](https://419.ecma-international.org/#bluetoothle-central) available starting in [Moddable SDK 5.10.0](https://github.com/Moddable-OpenSource/moddable/releases/tag/5.10.0). The implementation is currently available for the ESP32 family, Zephyr, Gecko Series 2, and macOS.

There are a few details to be aware of:

- The BLE In node payload is an `ArrayBuffer` rather than a Node `Buffer`. As a result, downstream nodes may need to be written a bit differently than in the examples. An easy workaround that works on both Node-RED desktop and Node-RED MCU Edition is to wrap `msg.payload` in a `Buffer` so that `var buffer = msg.payload;` becomes `var buffer = Buffer.from(msg.payload);`. See [Differences from Node-RED](../guide/differences.md#javascript).
- The `name` and `type` fields for services and characteristics are unavailable.
- BLE Out writes without response, as does the desktop Node-RED module. `msg.response` set to `true` writes with response. A characteristic that does not support writing without response is written with response.
- Handling of service `1800` (Generic Access) is inconsistent across platforms because of host restrictions. Don't be surprised by failures accessing characteristics of this service.

## Serial over Bluetooth LE

To exchange data with another device over Bluetooth LE without working with services and characteristics, use the [Serial nodes](./serial.md) with a Bluetooth LE transport.
