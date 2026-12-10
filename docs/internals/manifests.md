# Manifests

A Moddable SDK [manifest](https://moddable.com/documentation/tools/manifest) is a JSON file that describes the modules, data, and configuration of a build. Node-RED MCU Edition includes only the nodes that flows use, so each build needs a manifest that matches its flows. That manifest is assembled from three sources.

## Nodes Providing Manifests

A node may include a `moddable_manifest` property at the root of its exported JSON configuration. When building, `mcconfig` processes the contents of the property as a Moddable SDK manifest. This allows nodes to automatically include modules, data, and configurations. The MCU sensor and clock nodes use this capability, for example, to include the required driver.

```jsonc
{
    "id": "39f01371482a60fb",
    "type": "sensor",
    "z": "fd7d965ef27a87e2",
    "moddable_manifest": {
        "include": [
            "$(MODDABLE)/modules/drivers/sensors/tmp117/manifest.json"
        ]
    },
    ...
```

> **Note**: Nodes providing manifests should not use relative paths because the root for the relative path is the location of the flows.json file, which is not consistent.

## Node Types

Nodes that don't have a `moddable_manifest` property, including the Node-RED core nodes, are mapped to their manifests by the [`node_types.json`](https://github.com/phoddie/node-red-mcu/blob/main/node_types.json) file of Node-RED MCU Edition. For example, it includes the manifest for the `csv` node when a flow contains a CSV node. Types mapped to an empty string are built into the runtime.

```json
"csv": "$(NODEREDMCU)/nodes/parser/csv/manifest.json",
"change": "",
```

`NODEREDMCU` is the path to Node-RED MCU Edition.

## Flows Providing Manifests

A flow may also provide a manifest with a Comment node whose name begins with `moddable_manifest`. The comment's text is the manifest JSON. This is useful for configuration a flow depends on, such as the port of the HTTP server:

```json
{"config": {"noderedmcu": {"httpPort": 1880}}}
```

With the MCU plugin, a flow has another place for its manifest: the "MCU: manifest.json" tab of the flow's properties. See [Memory](../guide/memory.md#for-a-flow) for an example.

Other uses are adding a TLS certificate (see [TLS](../guide/network.md#tls)) and adding a module for a [Function node](../guide/function.md#using-modules).

```json
{"data": {"*": ["$(MODULES)/crypt/data/ca109.der"]}}
```

## Nodes from npm

When building with the MCU plugin, the plugin creates manifests for nodes installed from npm, from their `package.json`. It also has a library of manifests for packages that need more than that. See [manifest.json](https://github.com/ralphwetzel/node-red-mcu-plugin#manifestjson) in the plugin's documentation.
