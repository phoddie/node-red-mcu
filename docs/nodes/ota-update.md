# OTA Update Nodes

The OTA Update node installs new firmware on the MCU, over the network or from messages. Messages may come from any node, so an update can also be read from a file or received over Bluetooth LE. The Restart node restarts the MCU, which starts the new firmware. [OTA Updates](../guide/ota.md) explains how to use them.

## OTA Update

<img class="node" src="../images/nodes/ota-update.png" width="152" alt="ota-update node"/>

Installs firmware updates over the network or from messages. The node is in the [`@moddable-node-red/ota-update`](https://www.npmjs.com/package/@moddable-node-red/ota-update) package.

- [X] Pull: download a firmware image with HTTP GET
- [X] Push: receive a firmware image with HTTP PUT
- [X] Messages: receive a firmware image in messages from other nodes, for example a File In node, or a Serial In node over Bluetooth LE
- [X] HTTP can be turned off for projects that update only from messages

Implemented for the ESP32 family, for Zephyr boards with MCUboot, ESP8266, and Gecko Series 2. The update is installed when the MCU restarts, which a flow may do with the Restart node. See [OTA Updates](../guide/ota.md) for further details.

Implemented using [ECMA-419 Update](https://419.ecma-international.org/#storage-update).

## Restart

<img class="node" src="../images/nodes/mcu-restart.png" width="110" alt="restart node"/>

When any message is received, the "On Stop" code of Function nodes runs and then the MCU is restarted. The node is in the [`@moddable-node-red/mcu_restart`](https://www.npmjs.com/package/@moddable-node-red/mcu_restart) package.

- [X] Restart the MCU on any message

This is useful in many situations:

- Following the installation of an OTA update
- After changing global settings
- To periodically restart long-running devices
- In response to unexpected errors

In the simulator, the Restart node reloads the flow.

Implemented using ECMA-419 System object.
