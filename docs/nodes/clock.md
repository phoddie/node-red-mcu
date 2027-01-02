# Clock Node

The Clock node reads, sets, and configures a real-time clock (RTC). An RTC keeps the time while the MCU is off, and without a network. [Clocks](../hardware/clocks.md) lists the clocks with built-in support, and [Boards](../hardware/boards.md) lists the boards with a clock built in.

The node is in the [`@moddable-node-red/mcu`](https://www.npmjs.com/package/@moddable-node-red/mcu) package and appears in the MCU section of the palette.

## Clock

<img class="node" src="../images/nodes/mcu-clock.png" width="112" alt="clock node"/>

The Clock node performs one of three operations based on the input message.

1. Read the current time from the RTC
1. Set the current time of the RTC
1. Configure the RTC

| Input | | |
| :--- | :--- | :--- |
| `payload` | number | Optional. If not 0 or empty, a JavaScript time value to set the clock |
| `configuration` | object | Optional. If present, passed to the driver's `configure()` method |

| Output | | |
| :--- | :--- | :--- |
| `payload` | number | The current time of the clock as a JavaScript time value, milliseconds since January 1, 1970, UTC |

An Inject node's default timestamp payload sets the clock. To read the time, inject an empty payload.

- [X] Select Real-Time Clock driver
- [X] Set-up clock I/O
- [X] Get and set time
- [X] Properties sheet for configuration in Node-RED editor

Implemented with [ECMA-419 Real-Time Clock class](https://419.ecma-international.org/#real-time-clock-class-pattern) drivers.

In full Node-RED, the Clock node does nothing.

## Time on the MCU

An MCU with Wi-Fi sets its time from the network when it starts. See [Time](../guide/network.md#time). A flow can use the Clock node to set the RTC from the network time, and to read the time from the RTC when there is no network.
