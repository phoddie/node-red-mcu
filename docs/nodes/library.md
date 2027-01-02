# Library Nodes

Nodes from the [Node-RED library](https://flows.nodered.org) that Node-RED MCU Edition supports. Install them into the Node-RED editor, then configure and wire them as usual.

Other nodes from the library may also run. See [Third-Party Nodes](./third-party.md#nodes-written-for-node-red).

## Random

<img class="node" src="../images/nodes/random.png" width="132" alt="random node"/>

The [random](https://flows.nodered.org/node/node-red-node-random) node is supported.

## Display Property

<img class="node" src="../images/nodes/display-property.png" width="172" alt="display property node"/>

The [display property](https://flows.nodered.org/node/node-red-contrib-display-property) node shows a message property as its status.

- [X] Everything...
- [ ] ...except a nested property (`payload.temperature`) in `msg.property`

**Note:** The display property node is the implementation from the library (version 1.1.0) with a small change to take advantage of the `nodered2mcu` preprocessor. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

## Raspberry Pi Nodes

Node-RED MCU Edition also provides limited support for some Raspberry Pi I/O nodes, including rpi-gpio and rpi-neopixels. These are provided for projects that need to run on both MCUs and Raspberry Pi. They are implemented using the MCU nodes. For projects intended to be used only with Node-RED MCU Edition, the MCU nodes are preferred.

| Node | Package | On the MCU |
| :--- | :--- | :--- |
| rpi-gpio in | [node-red-node-pi-gpio](https://flows.nodered.org/node/node-red-node-pi-gpio) | Translated to a [Digital In](./io.md#digital-in) node |
| rpi-gpio out | [node-red-node-pi-gpio](https://flows.nodered.org/node/node-red-node-pi-gpio) | Translated to a [Digital Out](./io.md#digital-out) node, or in PWM mode a [PWM Out](./io.md#pwm-out) node |
| rpi-neopixels | [node-red-node-pi-neopixel](https://flows.nodered.org/node/node-red-node-pi-neopixel) | Translated to a [Neopixels](./neopixels.md) node |
| rpi-ds18b20 | [node-red-contrib-ds18b20-sensor](https://flows.nodered.org/node/node-red-contrib-ds18b20-sensor) | See [DS18B20](./sensors.md#ds18b20) |

## More Library Nodes

These nodes from the library are documented with the nodes they are most like.

| Node | Package |
| :--- | :--- |
| [openweathermap](./network.md#openweathermap) | [node-red-node-openweathermap](https://flows.nodered.org/node/node-red-node-openweathermap) |
| [Dashboard](./dashboard.md) | [node-red-dashboard](https://flows.nodered.org/node/node-red-dashboard) |
| [BLE Scanner, Device, In, Out](./ble.md) | [node-red-contrib-noble-bluetooth](https://github.com/clausbroch/node-red-contrib-noble-bluetooth) |
