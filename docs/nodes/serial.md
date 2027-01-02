# Serial Nodes

The serial nodes communicate over a serial port: a UART, or a Bluetooth LE connection using the Nordic UART Service. They are part of the [`@moddable-node-red/mcu`](https://www.npmjs.com/package/@moddable-node-red/mcu) package and appear in the MCU section of the palette.

They are adapted from [node-red-node-serialport](https://flows.nodered.org/node/node-red-node-serialport), the serial nodes of Node-RED. The nodes, their properties, and their messages are the same, so what you know about those nodes applies here. The differences are in the serial port: it is a UART or a Bluetooth LE connection, and some of its options are not available.

| Node | |
| :--- | :--- |
| Serial In | Sends a message with the data received |
| Serial Out | Writes `msg.payload` |
| Serial Request | Writes `msg.payload` and sends a message with the reply |
| Serial Control | Stops and starts the port, changes the baud rate, and reports the configuration |
| Serial Port | Configuration node shared by the others |

<img class="node" src="../images/nodes/mcu-serial-in.png" width="110" alt="serial in node"/> <img class="node" src="../images/nodes/mcu-serial-out.png" width="130" alt="serial out node"/> <img class="node" src="../images/nodes/mcu-serial-request.png" width="172" alt="serial request node"/> <img class="node" src="../images/nodes/mcu-serial-control.png" width="152" alt="serial control node"/>

Each node includes built-in documentation describing its inputs, outputs, and configuration options.

## Transports

**UART**. Uses a serial bus defined by the host (`default` unless another name is given), or the receive and transmit pins. The connection is always 8 data bits, no parity, and 1 stop bit.

**Bluetooth LE peripheral**. The device advertises the Nordic UART Service. The serial port is connected while a central is connected and subscribed.

**Bluetooth LE central**. The device connects to the first peripheral found whose name or address matches the Peripheral property. If the property is blank, it connects to the first peripheral found advertising the Nordic UART Service. If the connection is lost, it scans again.

Only the Bluetooth LE code for the transport selected is included in the build.

| Transport | Available on |
| :--- | :--- |
| UART | All MCUs |
| Bluetooth LE peripheral | ESP32 family, Gecko Series 2, and macOS |
| Bluetooth LE central | ESP32 family, Zephyr, Gecko Series 2, and macOS |

## Features

- [X] Serial port over UART, configured by bus or pins
- [X] Serial port over Bluetooth LE, as a peripheral or a central
- [X] Bluetooth LE central: `msg.response` set to `false` writes without response
- [X] Baud rate
- [X] Split input on a character, after a timeout, after a silence, or into fixed lengths
- [X] Wait for a start character
- [X] Output strings or binary buffers
- [X] Add a character to output messages
- [X] Serial Out and Serial Request send a `Buffer`, `Uint8Array`, or `ArrayBuffer` as binary data. See [Differences from Node-RED](../guide/differences.md#javascript)
- [X] Request: each reply goes to the request waiting for it, in order; timeout; `msg.count`
- [X] Control: query, enable, disable, change baud rate
- [ ] Data bits, parity, and stop bits (always 8 data bits, no parity, 1 stop bit)
- [ ] DTR, RTS, CTS, and DSR
- [ ] Control: change port
- [ ] Flows using the nodes of node-red-node-serialport. Replace them with these nodes

Implemented using [ECMA-419 Serial IO](https://419.ecma-international.org/#io-classes-serial), and ECMA-419 [Bluetooth LE Central](https://419.ecma-international.org/#bluetoothle-central) and [Bluetooth LE Peripheral](https://419.ecma-international.org/#bluetoothle-peripheral).

When editing pins on the Serial Port configuration node, there is an optional port field. Its behavior depends on the host platform. For most uses, leave the port field empty to select the host's default behavior.
- On ESP32, `port` corresponds to the "UART port number" in the [UART API](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/uart.html#universal-asynchronous-receiver-transmitter-uart). The default is to automatically select an available port.
- Zephyr cannot specify a serial connection by pins. Therefore, you must use the bus option instead to specify the UART's devicetree name.
- On Gecko Series 2, the port corresponds to the `EUSART` number. It defaults to 1.
- Raspberry Pi Pico, nRF52, ESP8266, macOS, Windows, and Linux all ignore the port.
