# Using Node-RED

Node-RED has many features. Even experienced users don't know all of them. This page introduces the ones most useful on an MCU and links to where Node-RED documents each.

If you are new to Node-RED, start with [Node-RED Concepts](https://nodered.org/docs/user-guide/concepts) and [Creating your first flow](https://nodered.org/docs/tutorials/first-flow).

## Editor

Flows are created in the Node-RED editor by dragging nodes from the palette to the workspace and wiring them together. Node-RED MCU Edition uses the editor unchanged. The MCU plugin adds a panel to its sidebar.

- [Using the Node-RED Editor](https://nodered.org/docs/user-guide/editor)
- [MCU Plugin](./plugin.md)

## Nodes

Node-RED includes a set of core nodes. Many more can be added to the palette. Every node has help in the Help tab of the editor's sidebar.

Most of the core nodes are available on the MCU. [Nodes](../nodes/index.md) lists them.

- [The Core Nodes](https://nodered.org/docs/user-guide/nodes)
- [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/) at FlowFuse, with details and examples for each node
- [Node-RED Cookbook](https://cookbook.nodered.org), with recipes for common tasks

## Messages

Nodes communicate by passing messages. A message is a JavaScript object. By convention, its `payload` property holds the data.

The Change node sets, moves, and deletes message properties without writing code. The Debug node shows messages in the sidebar, which is the best way to learn the structure of a message.

Some nodes work with message sequences: a group of messages related by their `parts` property. The Split node creates a sequence and the Join node combines one. The Sort and Batch nodes also work with sequences.

- [Working with messages](https://nodered.org/docs/user-guide/messages)

## Context

Context stores data outside of messages. A node, all the nodes of a flow, or all flows can share values. The Change, Inject, and Switch nodes can read and write context without code. The Context tab of the sidebar shows the current values.

On the MCU, context is stored in memory or in flash.

- [Working with context](https://nodered.org/docs/user-guide/context)
- [Context](./context.md) on the MCU

## Environment Variables

Environment variables keep configuration, such as the name of a server, out of the nodes that use it. They are set on a flow or a group, and may be used in almost any node property with `${NAME}`.

On the MCU, environment variables are resolved when flows are built.

- [Using environment variables](https://nodered.org/docs/user-guide/environment-variables)
- [Environment Variables](./environment.md) on the MCU

## Function Node

The Function node runs JavaScript code for each message. It is the way to do what other nodes cannot.

On the MCU, the code runs in the XS JavaScript engine with the modules of the Moddable SDK, not Node.js.

- [Using the Function node](https://nodered.org/docs/user-guide/writing-functions)
- [Function Node](./function.md) on the MCU

## Errors

A node reports an error when it cannot do its work. The Catch node receives errors, so a flow can respond to them. The Status node receives the status of other nodes, such as "connected" for an MQTT node. The Complete node receives a message when another node finishes with it.

These are particularly useful on an MCU, where nobody is watching the log.

- [Handling errors](https://nodered.org/docs/user-guide/handling-errors)

## Links

Link nodes connect flows without wires. A Link Out node sends to the Link In nodes it names, on any flow. The Link Call node sends to a Link In node and waits for a reply, like calling a function. This is a good way to reuse a group of nodes.

Subflows are another way to reuse nodes in Node-RED. They are not implemented on the MCU. Use Link Call instead.

## Groups and Junctions

A group collects nodes on the workspace. It can have its own environment variables, and Catch and Status nodes can be limited to the nodes of their group. A junction tidies up wiring.

On the MCU, groups that aren't needed and all junctions are removed when flows are built, so they use no memory.

## Developing Flows

Node-RED has advice on structuring flows as they grow.

- [Developing flows](https://nodered.org/docs/developing-flows/)
