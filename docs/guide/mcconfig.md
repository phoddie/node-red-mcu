# Command Line

Node-RED MCU Edition is a Moddable SDK project. It can be built and run with `mcconfig`, just like any Moddable SDK project. This is useful for automated builds, for projects with their own manifest, and for working on Node-RED MCU Edition itself.

Most users build with the [MCU plugin](./plugin.md) instead of the command line. If you use the MCU plugin, you don't need to read the rest of this page.

## Get the Project

```
git clone https://github.com/phoddie/node-red-mcu
```

## Export the Flows

The JSON version of the flows is stored in the `flows.json` file at the root of the project. First, export the flows from Node-RED.

1. Open the Node-RED project
1. From the Node-RED menu (top-right corner), select Export
1. On the Export tab, select "all flows"
1. Select Clipboard (not Local)
1. Select JSON (not Export nodes)
1. Select "Copy to Clipboard"

> **Warning**: Experienced Node-RED users may choose "selected nodes" or "current flow" on the Export tab in Step 3. Often this works. However, in some cases the flow fails because Node-RED doesn't export the global configuration nodes.<br>
> For example, "selected nodes" does not export MQTT Broker nodes required by MQTT In and MQTT Out nodes and exporting "current flow" does not export the global dashboard configuration node required by UI nodes. 

Then add the JSON to the project.

1. Open the `flows.json` file in the Node-RED MCU Edition project
1. Paste in the Node-RED JSON data

Exported flows do not include credentials. See [Credentials](./credentials.md).

## Build

Build and run as usual for the target device.

```
cd node-red-mcu
mcconfig -d -m -p esp32/moddable_six
```

Leave out `-p` to build for the simulator. For flows that use the network, pass the Wi-Fi credentials.

```
mcconfig -d -m -p esp32/moddable_six ssid="my wi-fi" password="secret"
```

> **Note**: Node-RED MCU Edition omits disabled flows, so they have no runtime cost.

The `flows.json` file is transformed by `nodered2mcu` as part of the build. If an error is detected, such as an unsupported feature, an error message is output and the build stops.

## Manifest

The project's `manifest.json` builds `flows.json`. To build flows stored elsewhere, change the `source` of the `nodered2mcu` transform to their path, without the `.json` extension.

```json
"modules": {
	"*": [
		"./main",
		{
			"source": "./flows",
			"transform": "nodered2mcu"
		}
	]
}
```

The manifests of the nodes used by the flows are added to the build automatically. See [Manifests](../internals/manifests.md).

The project includes these manifests.

| Manifest | |
| :--- | :--- |
| `manifest.json` | The project. Includes the host, `main.js`, and the flows |
| `manifest_host.json` | Memory and other configuration for each MCU family |
| `manifest_runtime.json` | Defines `NODEREDMCU`, the path to the project, for the manifests of nodes |
| `manifest_core.json` | The runtime, `nodered.js`, and the modules it requires |
| `manifest_ui.json` | The [Dashboard](./dashboard.md) nodes |

## Examples

The `examples` directory has flows to try.

| Example | |
| :--- | :--- |
| [`dashboard`](https://github.com/phoddie/node-red-mcu/tree/main/examples/dashboard) | User interfaces on a display |
| [`lower-case`](https://github.com/phoddie/node-red-mcu/tree/main/examples/lower-case) | A Node-RED node run by the [Compatibility node](../internals/creating-nodes.md) |
