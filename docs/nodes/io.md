# I/O Nodes

The I/O nodes connect flows to the pins of the MCU: digital, analog, PWM, pulse measurement, and I²C. They are in the [`@moddable-node-red/mcu`](https://www.npmjs.com/package/@moddable-node-red/mcu) package and appear in the MCU section of the Node-RED editor's palette.

Each node includes built-in documentation describing its inputs, outputs, and configuration options. This page summarizes them.

Nearly all the MCU nodes are implemented using the [ECMA-419 standard](https://419.ecma-international.org), the ECMAScript embedded systems API specification. This provides a rich set of features that run on a variety of microcontrollers. No knowledge of ECMA-419 is required to use the MCU nodes.

## Pins

A pin is a GPIO number (`13`) or, on hosts with GPIO port names (e.g. Zephyr), port name and number (`gpio0/13`).

Several nodes may use the same pin, as noted for each node.

## Digital In

<img class="node" src="../images/nodes/mcu-digital-in.png" width="130" alt="digital in node"/>

Sends a message when a digital input changes.

| Output | | |
| :--- | :--- | :--- |
| `payload` | number | 0 or 1 |
| `topic` | string | `gpio/` followed by the pin, e.g. `gpio/13` (same as "rpi-gpio in" node) |

- [X] Select pin
- [X] Pull-up and pull-down resistor options
- [X] Multiple nodes can share a single pin
- [X] Sets `topic` on message
- [X] Read initial state of pin on start
- [X] Debounce
- [X] Status
- [X] Invert

Implemented with [ECMA-419 Digital class](https://419.ecma-international.org/#io-classes-digital).

If the "rpi-gpio in" node from [node-red-node-pi-gpio](https://flows.nodered.org/node/node-red-node-pi-gpio) is used in flows, it is translated to a Digital In node.

## Digital Out

<img class="node" src="../images/nodes/mcu-digital-out.png" width="130" alt="digital out node"/>

Sets a digital output.

| Input | | |
| :--- | :--- | :--- |
| `payload` | number | 1 (or `true`) sets the output to 1, and 0 (or `false`) sets it to 0 |

- [X] Select pin
- [X] Initialize initial pin state option
- [X] Multiple nodes can share a single pin
- [X] Status & Done
- [X] Invert

Implemented with [ECMA-419 Digital class](https://419.ecma-international.org/#io-classes-digital).

If the "rpi-gpio out" node from [node-red-node-pi-gpio](https://flows.nodered.org/node/node-red-node-pi-gpio) is used in digital output mode in flows, it is translated to a Digital Out node.

## PWM Out

<img class="node" src="../images/nodes/mcu-pwm-out.png" width="130" alt="PWM out node"/>

Sets a PWM output, e.g. to dim an LED.

| Input | | |
| :--- | :--- | :--- |
| `payload` | number | value from 0.0 to 1.0 |

- [X] Select pin
- [X] Multiple nodes can share a single GPIO
- [X] Set frequency
- [X] Status & Done

Implemented with [ECMA-419 PWM class](https://419.ecma-international.org/#io-classes-pulse-width-modulation).

If the "rpi-gpio out" node from [node-red-node-pi-gpio](https://flows.nodered.org/node/node-red-node-pi-gpio) is used in PWM mode in flows, it is translated to a PWM Out node.

## Analog

<img class="node" src="../images/nodes/mcu-analog.png" width="112" alt="analog node"/>

Reads an analog input when a message is received.

| Output | | |
| :--- | :--- | :--- |
| `payload` | number | analog reading from 0.0 to 1.0 |
| `resolution` | number | number of bits of resolution provided by the input |

- [X] Analog input pin
- [X] Resolution
- [X] Status and Done

Implemented with [ECMA-419 Analog class](https://419.ecma-international.org/#io-classes-analog-input).

## Pulse Width

<img class="node" src="../images/nodes/mcu-pulse-width.png" width="150" alt="pulse width node"/>

Sends a message with the width of each pulse on an input.

| Output | | |
| :--- | :--- | :--- |
| `payload` | number | measured pulse width in microseconds |

- [X] Input pin
- [X] Pin resistors
- [X] Edges
- [X] Status

Implemented with ECMA-419 PulseWidth class.

## Pulse Count

<img class="node" src="../images/nodes/mcu-pulse-count.png" width="150" alt="pulse count node"/>

Counts pulses, e.g. from a quadrature (rotary) encoder. Sends a message when the count changes.

| Output | | |
| :--- | :--- | :--- |
| `payload` | number | current pulse count (always an integer, and may be negative) |

- [X] Signal and control pins
- [X] Status

Implemented with [ECMA-419 PulseCount class](https://419.ecma-international.org/#io-classes-pulse-count).

## I²C In

<img class="node" src="../images/nodes/mcu-i2c-in.png" width="112" alt="I²C in node"/>

Reads from an I²C device when a message is received.

Modeled on the "i2c in" node of [node-red-contrib-i2c](https://flows.nodered.org/node/node-red-contrib-i2c), the I²C nodes used with Node-RED on Raspberry Pi. The messages are the same, so what you know about that node applies here. The I²C bus is selected by name or by pins, rather than by number.

| Input | | |
| :--- | :--- | :--- |
| `address` | number | Optional. I²C address, if not set in the node |
| `command` | number | Optional. I²C command, if not set in the node |
| `bytes` | number | Optional. Number of bytes to read, if not set in the node |

| Output | | |
| :--- | :--- | :--- |
| `payload` | buffer or number | the bytes read, or a number when one byte is read |
| `address` | number | the I²C address read from |
| `command` | number | the I²C command, or `NaN` if none |
| `size` | number | the number of bytes read |

- [X] Configure bus or pins
- [X] Bus speed
- [X] Static & dynamic address
- [X] Static & dynamic command
- [X] Byte count to read
- [ ] Flows using the "i2c in" node of node-red-contrib-i2c. Replace it with this node
- [ ] "i2c scan" node

Implemented with [ECMA-419 I²C class](https://419.ecma-international.org/#io-classes-i-c-synchronous-io).

## I²C Out

<img class="node" src="../images/nodes/mcu-i2c-out.png" width="112" alt="I²C out node"/>

Writes to an I²C device.

Modeled on the "i2c out" node of [node-red-contrib-i2c](https://flows.nodered.org/node/node-red-contrib-i2c). The messages are the same. As there, the input message is sent on unchanged after the write, so I²C Out nodes can be chained.

| Input | | |
| :--- | :--- | :--- |
| `payload` | buffer, array, string, or number | the data to write |
| `address` | number | Optional. I²C address, if not set in the node |
| `command` | number | Optional. I²C command, if not set in the node |
| `bytes` | number | Optional. Size of a number payload, if not set in the node |

- [X] Configure bus or pins
- [X] Bus speed
- [X] Static & dynamic address
- [X] Static & dynamic command
- [X] Byte count for integer payloads
- [ ] Flows using the "i2c out" node of node-red-contrib-i2c. Replace it with this node

Implemented with [ECMA-419 I²C class](https://419.ecma-international.org/#io-classes-i-c-synchronous-io).
