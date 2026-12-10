# Run on a Device

Running flows on an MCU takes the same steps as the simulator, with a build configuration for your board.

## Set Up the Tools

Install the Moddable SDK tools for your MCU, as described in [Install](./install.md#moddable-sdk). Before going further, confirm that the `helloworld` example of the Moddable SDK builds and runs on your board.

## Add a Build Configuration

In the MCU panel, select "Add config...".

1. Set the first menu to the family of your MCU, e.g. ESP32
1. Set the second menu to your board. If your board is not listed, select the generic entry, e.g. `esp32`
1. Enter the serial port your board is connected to

<img src="../images/build-configuration.png" width="360" alt="Build configuration for an ESP32"/>

"Show more options..." has the rest of the settings. These are the ones used most.

| Option | |
| :--- | :--- |
| Instrumentation | Debug builds connect to the editor. Select none for a release build |
| Config Arguments | Passed to the build, same as `key=value` arguments of `mcconfig` |
| Creation Params | Memory configuration of the JavaScript virtual machine. See [Memory](../guide/memory.md) |
| WiFi | SSID and password of your Wi-Fi network, for flows that use the network |
| UI Support | Enable for flows that use [Dashboard](../guide/dashboard.md) nodes on a board with a display |

See [MCU Plugin](../guide/plugin.md) for more about build configurations.

## Build

Check the flows to build, Deploy, and select Build. The flows are compiled and installed on the board, then start to run. As in the simulator, the editor shows the output of Debug nodes and the status of nodes.

Disconnect the board from your computer and power it another way. The flows start when the board does.

## Use the Hardware

The MCU nodes connect flows to the pins of the MCU. This flow turns on an LED while a button is pressed, and reports each change.

<img src="../images/flow-button.png" width="388" alt="Digital In node connected to Digital Out and Debug nodes"/>

The Digital In node is set to pin 0 with a pull-up resistor. The Digital Out node is set to pin 2. Use the pin numbers of the button and LED on your board. Many ESP32 boards have a button on pin 0 and an LED on pin 2.

## Read a Sensor

The Sensor node reads from any of the [supported sensors](../hardware/sensors.md). This flow reads a TMP117 temperature sensor every ten seconds.

<img src="../images/flow-temperature.png" width="674" alt="Inject node connected to Sensor node connected to Debug node"/>

Select the sensor in the node's property sheet. For a sensor wired to your board, set how it is connected. Sensors built in to your [board](../hardware/boards.md) are already set up.

<img src="../images/sensor-node.png" width="480" alt="Property sheet of the Sensor node"/>

## Next

- The [User Guide](../guide/index.md) explains what is different when flows run on an MCU
- [Nodes](../nodes/index.md) lists the supported nodes
- [Hardware](../hardware/index.md) lists boards, sensors, and clocks
