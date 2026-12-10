# Common Nodes

The nodes of the common section of the Node-RED palette. Each node is documented in the Help tab of the Node-RED editor's sidebar. FlowFuse's [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/common/) documentation has more detail and examples for most of them. Node-RED's [The Core Nodes](https://nodered.org/docs/user-guide/nodes) introduces Inject and Debug, and [Handling errors](https://nodered.org/docs/user-guide/handling-errors) explains Catch and Status.

Implemented features are checked.

## Inject

<img class="node" src="../images/nodes/inject.png" width="136" alt="inject node"/>

- [X] Injects multiple properties
- [X] Property values Boolean, timestamp, JSON, number, string, and buffer
- [X] "Inject once after"
- [X] "Repeat after"
- [X] Property values msg., flow., global.
- [X] Environment variables
- [ ] Property values expression (JSONata)
- [ ] Interval between times
- [ ] At a specific time

See [Inject documentation](https://flowfuse.com/docs/node-red/core-nodes/common/inject/) on FlowFuse.

## Debug

<img class="node" src="../images/nodes/debug.png" width="128" alt="debug node"/>

- [X] Console output is displayed in the xsbug log pane
- [X] Sidebar output is displayed in the xsbug log pane
- [X] Display of selected property or complete message
- [X] Output to node status
- [X] Active
- [X] Relay to Node-RED Editor
- [ ] JSONata expression

See [Debug documentation](https://flowfuse.com/docs/node-red/core-nodes/common/debug/) on FlowFuse.

The Debug node displays binary data (`ArrayBuffer`, `Buffer`, `TypedArray`, and `DataView`) as a string in the form `"Uint8Array:2 bytes:48A6"`. The data bytes are hex encoded and truncated after the first 32-bytes.

## Complete

<img class="node" src="../images/nodes/complete.png" width="130" alt="complete node"/>

- [X] Implemented

See [Complete documentation](https://flowfuse.com/docs/node-red/core-nodes/common/complete/) on FlowFuse.

## Catch

<img class="node" src="../images/nodes/catch.png" width="110" alt="catch node"/>

- [X] "Catch errors from all nodes"
- [X] "Catch errors from selected nodes"
- [X] "Catch errors from nodes in same group"
- [X] "Ignore errors handled by other Catch nodes"

See [Catch documentation](https://flowfuse.com/docs/node-red/core-nodes/common/catch/) on FlowFuse.

## Status

<img class="node" src="../images/nodes/status.png" width="110" alt="status node"/>

- [X] "Report status from all nodes"
- [X] "Report status from selected nodes"
- [X] "Report status from nodes in same group"
- [X] Status relayed to Node-RED Editor

See [Status documentation](https://flowfuse.com/docs/node-red/core-nodes/common/status/) on FlowFuse.

## Link In

<img class="node" src="../images/nodes/link-in.png" width="40" alt="link in node"/>

- [X] Implemented

See [Link documentation](https://flowfuse.com/docs/node-red/core-nodes/common/link/) on FlowFuse.

## Link Call

<img class="node" src="../images/nodes/link-call.png" width="132" alt="link call node"/>

- [X] Implemented
- [X] Timeout
- [X] Nested Link Calls
- [X] Dynamic link target (`msg.target`)

See [Link documentation](https://flowfuse.com/docs/node-red/core-nodes/common/link/) on FlowFuse.

## Link Out

<img class="node" src="../images/nodes/link-out.png" width="40" alt="link out node"/>

- [X] "Send to all connected link nodes"
- [X] "Return to calling link node"

See [Link documentation](https://flowfuse.com/docs/node-red/core-nodes/common/link/) on FlowFuse.

## Comment

<img class="node" src="../images/nodes/comment.png" width="128" alt="comment node"/>

- [X] Supported

See [Comment documentation](https://flowfuse.com/docs/node-red/core-nodes/common/comment/) on FlowFuse.

Comment nodes are removed at build-time.

## Junction

- [X] Supported

Junction nodes are optimized out by `nodered2mcu` by replacing each junction with direct wires between its inputs and outputs. Consequently, Junction nodes have a zero-cost at runtime in Node-RED MCU Edition.
