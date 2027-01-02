# Sensor Nodes

The Sensor node reads from any sensor with an ECMA-419 driver. [Sensors](../hardware/sensors.md) lists the sensors with built-in support, and [Boards](../hardware/boards.md) lists the boards with sensors built in.

## Sensor

<img class="node" src="../images/nodes/sensor.png" width="112" alt="sensor node"/>

The Sensor node is in the [`@moddable-node-red/mcu`](https://www.npmjs.com/package/@moddable-node-red/mcu) package and appears in the MCU section of the palette.

Reads a sample from a sensor when a message is received.

<img src="../images/sensor-node.png" width="480" alt="Property sheet of the Sensor node"/>

| Input | | |
| :--- | :--- | :--- |
| `configuration` | object | Optional. If present, passed to the driver's `configure()` method and no sample is taken |

| Output | | |
| :--- | :--- | :--- |
| `payload` | object | sample object returned by the driver's `sample()` method |
| `callback` | string | if the sample was triggered by a callback, the name of the callback |

A repeating Inject node is convenient for periodic sampling.

<img src="../images/flow-temperature.png" width="674" alt="Inject node connected to Sensor node connected to Debug node"/>

The format of the sample is defined by [ECMA-419](https://419.ecma-international.org/#sensor-classes) based on the type of sensor. A temperature sensor, for example, has a `temperature` property in degrees Celsius.

Some sensors report when a reading is ready. For these, no input message is required. The message output has a `callback` property with the name of the callback as defined by the driver, e.g. `onAlert`.

- [X] Select sensor driver
- [X] Set-up sensor I/O
- [X] Retrieve sensor samples from any ECMA-419 Sensor Class Pattern driver
- [X] Simulated implementation for testing in full Node-RED
- [X] Properties sheet for configuration in Node-RED editor

Implemented with [ECMA-419 Sensor Class Pattern](https://419.ecma-international.org/#sensor-class-pattern) drivers.

When running in full Node-RED, the Sensor node generates simulated sensor values for common sensor types. This is useful for debugging flows before deploying them to the MCU.

## DS18B20

<img class="node" src="../images/nodes/rpi-ds18b20.png" width="152" alt="rpi-ds18b20 node"/>

- [X] Multiple temperature sensors
- [X] Individual messages or array
- [X] Use `msg.array` to select output format
- [ ] Use `topic` to select single sensor
- [ ] `id` property in output matches Node-RED

Implemented using "rpi-ds18b20" node from [node-red-contrib-ds18b20-sensor](https://flows.nodered.org/node/node-red-contrib-ds18b20-sensor), with OneWire bus module and DS18X20 temperature sensor module. The OneWire bus is available on ESP8266 and ESP32. The simulator uses simulated temperature sensors. Building for platforms without OneWire support fails.
