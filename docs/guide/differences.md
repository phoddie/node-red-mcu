# Differences from Node-RED

The goal of Node-RED MCU Edition is to behave the same as Node-RED, so that Node-RED developers can apply their knowledge and experience to MCUs without encountering confusing and unnecessary differences. The goal is not to provide all the features of Node-RED, as some are impractical or impossible on this class of device.

## Unsupported Features Are Errors

Where practical, `nodered2mcu` reports an error when building flows that use a feature that isn't implemented, rather than building a flow that behaves differently from Node-RED. The error names the node, and the build stops.

[Nodes](../nodes/index.md) lists the features of each node. Unchecked features are those not implemented.

## Not Implemented

- **Subflows**. Use [Link Call](./node-red.md#links) to reuse nodes.
- **JSONata**. Expressions in the Change, Switch, Inject, Sort, Join, and other nodes are not available. JSONata is large for an MCU. Use a Function node.
- **Node.js**. Nodes and Function nodes that depend on Node.js modules do not run. See [Function Node](./function.md).
- **Context stores** other than memory and file. See [Context](./context.md).

## Flows Don't Stop

In Node-RED, flows stop and restart on each Deploy. On the MCU, flows start when the MCU does and run until it loses power or restarts. To install changed flows, build again.

- The "On Stop" code of a Function node runs only when the Restart node restarts the MCU
- The `"close"` event of a node is never sent

## Everything's Built In

In Node-RED, nodes are installed while it runs. On the MCU, the firmware contains exactly the nodes the flows use. Unused nodes take no space.

- Disabled nodes and disabled flows are eliminated at build-time
- Comment nodes and Junction nodes are eliminated at build-time
- Groups with no environment variables are eliminated at build-time
- Environment variables in node properties are evaluated at build-time

## JavaScript

- Code runs in strict mode
- The built-in objects of JavaScript, such as `Object.prototype`, are frozen. Code that modifies them fails
- Some nodes output binary data as an `ArrayBuffer` or `Uint8Array` rather than a `Buffer`
- Nodes that take a `Buffer` also accept a `Uint8Array` as binary data. Node-RED requires a `Buffer`: depending on the node, it sends a `Uint8Array` as JSON or as text
- The Debug node displays binary data as a string in the form `"Uint8Array:2 bytes:48A6"`

## Resources

An MCU has kilobytes of RAM where a computer has gigabytes. Flows that work with small messages run well. Flows that hold large amounts of data in memory, e.g. parsing a large document, may not fit.

- Memory for JavaScript is fixed when the firmware is built. See [Memory](./memory.md)
- The number of network connections is limited. See [Network](./network.md#limits)
- Flash storage wears out if written continuously. See [Context](./context.md#file-context)

## Network

- The HTTP server listens on port 80, not 1880
- The certificates to verify TLS servers must be included in the build

See [Network](./network.md).

## Runtime

This is a summary of what is implemented in the Node-RED MCU Edition runtime.

- [X] Nodes (see [Nodes](../nodes/index.md))
	- [X] Disabled nodes eliminated at build-time
- [X] Flows
	- [X] Multiple
	- [X] Configuration
	- [X] Disabled flows eliminated at build-time
	- [X] Environment variables defined in editor
	- [ ] Sub-flows
- [X] Links
- [X] Context
	- [X] Global
	- [X] Flow
	- [X] Node
	- [X] in-memory context
	- [X] file context
- [X] Outputs
	- [X] Single node output
	- [X] Output connects to multiple inputs
	- [X] Multiple node output
- [X] Messages
	- [X] Shallow copy on send
	- [X] Synchronous send
	- [X] ID assigned to each message
	- [X] Asynchronous send
	- [X] Deep copy on send
- [X] Instantiation
	- [X] Node-RED JSON transformed to JavaScript during build
	- [X] 1:1 map from JSON type to class (maybe not always optimal)
- [X] Environment variables (see [Environment Variables](./environment.md))
- [X] Groups
	- [X] Groups with no environment variables eliminated at build-time
	- [X] Environment variables
