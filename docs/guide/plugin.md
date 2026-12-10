# MCU Plugin

The [MCU plugin](https://github.com/ralphwetzel/node-red-mcu-plugin) by Ralph Wetzel integrates Node-RED MCU Edition into the Node-RED editor. It is the recommended way to build flows. [Install](../getting-started/install.md#mcu-plugin) explains how to add it to Node-RED.

The plugin adds an MCU panel to the editor's sidebar.

<img src="../images/editor-mcu-panel.png" width="760" alt="The Node-RED editor with the MCU panel"/>

## Flows to Build

The top of the MCU panel lists your flows. Check the ones to build for the MCU, then Deploy.

A flow selected for the MCU is in stand-by in Node-RED. It does not run on your computer. It waits for the MCU to connect. To run the flow in Node-RED again, uncheck it and Deploy.

Flows that are not selected continue to run in Node-RED as usual. This makes it possible to build a project with some flows on the MCU and others in Node-RED, for example communicating by MQTT.

Configuration nodes used by the selected flows, such as an MQTT broker, are included in the build.

## Build Configurations

A build configuration describes a target: the MCU, the board, and the build options. Create one for each device you build for with "Add config...".

<img src="../images/build-configuration.png" width="360" alt="Build configuration for an ESP32"/>

The first menu is the MCU family, or Simulator. The second is the board, which the Moddable SDK calls the platform. For an MCU, the third field is the serial port the board is connected to.

"Show more options..." has the rest.

| Option | |
| :--- | :--- |
| Build Target | The step of the build to run. `all` builds and installs |
| Instrumentation | Debug builds connect to the editor and to `xsbug`. Select none for a release build |
| Debug Target | Where debug output goes: `xsbug` or `console` |
| Config Arguments | JSON object of `key=value` arguments, same as the arguments of [`mcconfig`](https://moddable.com/documentation/tools/tools#arguments) |
| Creation Params | JSON object for the [`creation`](https://moddable.com/documentation/tools/manifest#creation) section of the manifest, to set the memory available to flows. See [Memory](./memory.md) |
| WiFi | SSID and password of your Wi-Fi network. These have precedence over those in Config Arguments |
| UI Support | Enable for flows that use [Dashboard](./dashboard.md) nodes. Adds options for the display |

## Build

Select Build. The Console Monitor tab shows the output of the build tools. If `nodered2mcu` finds a feature in your flows that is not supported, the build stops and the Console Monitor shows the error.

The plugin creates the project in the `mcu-plugin-cache` directory of your Node-RED user directory, with one directory for each build configuration.

## While Connected

A debug build stays connected to the editor.

- The output of Debug nodes appears in the Debug sidebar
- The status of nodes appears below them in the workspace
- The buttons of Inject nodes send their message on the MCU

A release build is not connected. It is smaller and faster, and is the build to use for a finished project.

## What the Plugin Takes Care Of

- **Credentials**. Node-RED keeps credentials out of exported flows. The plugin adds them to the build. See [Credentials](./credentials.md).
- **Manifests**. The plugin creates the Moddable SDK manifest for the nodes your flows use, including nodes installed from npm.
- **Junctions and links**. Junction nodes and Link nodes are replaced by direct connections.

## Mods

The plugin can build flows as a [mod](./mods.md), which installs much faster than a full build. This is experimental. See the plugin's [mods documentation](https://github.com/ralphwetzel/node-red-mcu-plugin/blob/main/mods.md).

## More

The plugin's [readme](https://github.com/ralphwetzel/node-red-mcu-plugin#readme) covers running Node-RED as a service on a Raspberry Pi and other details.
