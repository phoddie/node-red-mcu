# Runtime Notes

Notes on how the Node-RED MCU Edition runtime is implemented. The runtime is [`nodered.js`](https://github.com/phoddie/node-red-mcu/blob/main/nodered.js).

## Nodes

Every node is an instance of a subclass of `Node`, the fundamental node type of the runtime. The nodes built into the runtime (Inject, Change, Switch, Function, and others) are in `nodered.js`. Other nodes are separate modules, included in the build only when a flow uses them.

There is a 1:1 map from the `type` of a node in the Node-RED JSON to a class.

## Messages

Messages sent between nodes are sent asynchronously to avoid JavaScript stack overflows on long chains of nodes. This also matches full Node-RED's message queuing behavior.

A message is copied when it is sent, so a node may change the message it receives without affecting other nodes.

## Contexts

Memory contexts are a JavaScript `Map`. File contexts use the [ECMA-419 Key-Value](https://419.ecma-international.org/#storage-keyvalue) module of the Moddable SDK. The domain of the key-value store is derived from the ID of the node or flow, shortened to no more than 15 characters to work with the ESP-IDF NVS library.

[Context](../guide/context.md) describes the constraints of file contexts.

## Complete and Catch Nodes
The Complete and Catch nodes receive messages from one or more nodes referenced by their `scope` property. This organization reflects the UI of the Node-RED Editor, where the user configures the scope of Complete and Catch nodes by selecting the nodes they reference. From a runtime perspective, this organization is inefficient as it requires each node receiving a message to check if the node is in-scope for any Complete or Catch nodes.

The full Node-RED runtime optimizes this by building a map at start-up for the Complete and Catch nodes for each node and then consulting that map for each message. In Node-RED MCU Edition, the organization is inverted by `nodered2mcu`. Each node that is in scope for Complete and Catch nodes, has a list of references to those nodes, similar to the `wires` node list used for a node's outputs. This simplifies the runtime beyond the full Node-RED runtime. It also eliminates the need to create a closure for each `done()` for nodes that are not in scope of any Complete or Catch nodes.

The transformation and optimization of the Complete and Catch node structure by `nodered2mcu` is a bit obscure but the benefits are not: the runtime memory use and load are reduced so flows run more efficiently on constrained hardware.

Status nodes are implemented using the same optimization.

## Wi-Fi and Time

The runtime replaces the Moddable SDK's network setup with [`setupwifi.js`](https://github.com/phoddie/node-red-mcu/blob/main/setupwifi.js), which connects to Wi-Fi, reconnects when the connection is lost, and sets the time using SNTP. [`setuptimezone.js`](https://github.com/phoddie/node-red-mcu/blob/main/setuptimezone.js) saves the time zone when the debugger is connected and restores it when it is not.

## Editor Connection

A debug build can relay the output of Debug nodes and the status of nodes to the Node-RED editor, and receive commands such as the button of an Inject node. This uses the `xsbug` protocol of the debugger connection. It is enabled with `config.noderedmcu.editor` in the manifest, which the MCU plugin sets.
