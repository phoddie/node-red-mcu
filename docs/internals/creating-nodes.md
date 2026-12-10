# Creating Nodes

A node for Node-RED has two parts: an HTML file that defines the node in the editor, and a JavaScript file that runs it. Node-RED's [Creating Nodes](https://nodered.org/docs/creating-nodes/) explains both.

For Node-RED MCU Edition, the editor part is unchanged. The property sheet, help, and palette entry work the same, because the editor is the same. The JavaScript that runs the node is what changes. There are two ways to provide it.

| | |
| :--- | :--- |
| [Compatibility Node](#compatibility-node) | Runs the JavaScript written for Node-RED, if it doesn't depend on Node.js |
| [Node class](#node-class) | An implementation for the MCU. Smaller and faster |

## Compatibility Node

The Compatibility Node runs nodes written for Node-RED. It is able to run the `lower-case` example from ["Creating your first node"](https://nodered.org/docs/creating-nodes/first-node) without any changes.

```js
module.exports = function(RED) {
    function LowerCaseNode(config) {
        RED.nodes.createNode(this,config);
        var node = this;
        node.on('input', function(msg) {
            msg.payload = msg.payload.toLowerCase();
            node.send(msg);
        });
    }
    RED.nodes.registerType("lower-case",LowerCaseNode);
}
```

Several nodes of Node-RED MCU Edition are the Node-RED implementation run this way, with small changes: CSV, Delay, Trigger, Join, Sort, Batch, and others.

The Node-RED nodes, including the `lower-case` example, are written as CommonJS modules. The XS JavaScript engine supports only standard ECMAScript modules (ESM). This leads to some limitations: `module.exports` can only be set once and any other exported properties are ignored. Because all modules are loaded as standard ECMAScript modules, nodes run by the Compatibility Node run in strict mode.

- [X] `config` passed to node implementation for initialization
- [X] `.on()` and `.off()` to register event handlers
- [X] `"input"` event
- [ ] `"close"` event
- [X] `node.send()` and `send()` to send messages
- [X] `.log()`, `.warn()`, and `.error()`
- [X] `.status()`
- [X] `done` and `.done()`

While a degree of source code compatibility is provided, the Compatibility Node does not attempt to emulate the (substantial) Node.js runtime. Consequently, it only runs nodes compatible with the features available in the Moddable SDK runtime.

Nodes must be added to the manifest to be included in the build. See the [`lower-case`](https://github.com/phoddie/node-red-mcu/tree/main/examples/lower-case) example.

```json
{
	"modules": {
		"*": "./lower-case"
	},
	"preload": "lower-case"
}
```

> **Note**: The `CompatibilityNode` is implemented as a subclass of `Node`, the fundamental node type of the Node-RED MCU Edition runtime. The `CompatibilityNode` class adds features for compatibility that use more memory and CPU power. For efficiency, internal nodes (`inject`, `split`, `http-request`, etc.) are subclasses of `Node`.

### Adapting a Node

A node that uses Node.js can often be adapted. The approach that works best is to start from the latest source of the node and make only the changes the MCU needs. A later update is then a small change.

- Replace `require` with `import`
- Replace Node.js dependencies with modules in the Moddable SDK, e.g. an HTTP library with `fetch`
- Optimize as necessary. Nodes written for a computer may not be optimal on a microcontroller. See [Optimizing Embedded JavaScript](https://www.moddable.com/guides/jsoptimization/index).
- Keep the rest as it is

The [openweathermap node](https://github.com/phoddie/node-red-mcu/blob/main/nodes/weather/openweathermap/weather.js) was adapted this way.

## Node Class

A node implemented for the MCU is a subclass of `Node`. This is the `lower-case` node again.

```js
import {Node} from "nodered";

class LowerCaseNode extends Node {
	onStart(config) {
		super.onStart(config);
		// additional initialization
	}
	onMessage(msg, done) {
		msg.payload = msg.payload.toLowerCase();
		done();
		return msg;
	}

	static type = "lower-case";
	static {
		RED.nodes.registerType(this.type, this);
	}
}
```

| | |
| :--- | :--- |
| `onStart(config)` | Called once, when flows start. `config` has the properties of the node from the editor. Call `super.onStart(config)` first |
| `onMessage(msg, done)` | Called for each message. Return a message to send it. Call `done()` when finished with the message, or `done(error)` to report an error |
| `onStop()` | Optional. Called when the Restart node restarts the MCU. Messages sent then are not delivered |
| `send(msg)` | Sends a message. An array sends to more than one output |
| `status(status)` | Sets the status of the node |
| `error(error, msg)` | Reports an error. With `msg`, the error goes to Catch nodes |
| `warn(text)`, `log(text)` | Logs a message |
| `static type` | The type of the node, same as in the editor |

The manifest names the module after the type.

```json
{
	"modules": {
		"lower-case": "./lower-case-mcu"
	},
	"preload": "lower-case"
}
```

The JavaScript file for Node-RED is still needed, so the node can be added to the editor. If the node only makes sense on an MCU, it may do nothing there, or simulate the hardware as the Sensor node does.

## Including the Node in a Build

The build needs the manifest of the node. See [Manifests](./manifests.md).

- A node can name its manifest in a `moddable_manifest` property with a default value, as the MCU nodes do

	```js
	defaults: {
		name: { value:"" },
		moddable_manifest: {value: {include: "$(NODEREDMCU)/nodes/mcu/digital/manifest.json"}},
	},
	```

- The MCU plugin creates a manifest for a node installed from npm
- Nodes in Node-RED MCU Edition are listed in `node_types.json`

## Using the Hardware

Use the [ECMA-419](https://419.ecma-international.org) APIs of the Moddable SDK for I/O. A node written with ECMA-419 runs on every MCU the Moddable SDK supports. The MCU nodes in [`nodes/mcu`](https://github.com/phoddie/node-red-mcu/tree/main/nodes/mcu) are examples.

For a sensor or real-time clock, a node may not be needed. A driver that follows the ECMA-419 class pattern works with the [Sensor](../nodes/sensors.md#sensor) and [Clock](../nodes/clock.md) nodes. The Moddable SDK guide [Implementing ECMA-419 Modules](https://moddable.com/guides/implement419/index) explains how to write one.

## Help

Write the help of the node following Node-RED's [Help style guide](https://nodered.org/docs/creating-nodes/help-style-guide). Note in the help what the node does when it runs in full Node-RED.

## Sharing

Publish the node to npm, as for any Node-RED node. See [Packaging](https://nodered.org/docs/creating-nodes/packaging). Add the keyword `node-red-mcu` so others can find it. Please let us know about your node so we can add it to the [Third-Party Nodes list](../nodes/third-party.md).
