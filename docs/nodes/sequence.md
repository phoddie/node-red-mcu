# Sequence Nodes

The nodes of the sequence section of the Node-RED palette. They work with message sequences, as explained in Node-RED's [Working with messages](https://nodered.org/docs/user-guide/messages#message-sequences). Each node is documented in the Help tab of the Node-RED editor's sidebar. FlowFuse's [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/sequence/) documentation has more detail and examples for each.

Binary data may be a `Uint8Array` as well as a `Buffer`. See [Differences from Node-RED](../guide/differences.md#javascript).

Implemented features are checked.

## Split

<img class="node" src="../images/nodes/split.png" width="112" alt="split node"/>

- [X] Array
- [X] String
- [X] Object
- [X] Copy key to msg.[]
- [X] Binary
- [X] "Handle as a stream of messages"
- [X] Works with Complete nodes
- [ ] Property other than `msg.payload`

See [Split documentation](https://flowfuse.com/docs/node-red/core-nodes/sequence/split/) on FlowFuse.

The split implementation has some obscure differences in how it triggers Complete nodes from the Node-RED implementation. These differences are noted in issue reports [3982](https://github.com/node-red/node-red/issues/3982) and [3983](https://github.com/node-red/node-red/issues/3983). The intent is for the MCU implementation to match Node-RED once the expected behavior is better understood.

## Join

<img class="node" src="../images/nodes/join.png" width="112" alt="join node"/>

- [X] Everything...
- [ ] ...except reduce (which depends on JSONata)

See [Join documentation](https://flowfuse.com/docs/node-red/core-nodes/sequence/join/) on FlowFuse.

**Note:** The Join node is based on the full Node-RED implementation with a few changes to take advantage of the `nodered2mcu` preprocessor. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

## Sort

<img class="node" src="../images/nodes/sort.png" width="112" alt="sort node"/>

- [X] Everything...
- [ ] ...except JSONata expressions

See [Sort documentation](https://flowfuse.com/docs/node-red/core-nodes/sequence/sort/) on FlowFuse.

Further optimizations should be possible by having `nodered2mcu` generate a targeted handler for simple cases (sorting property of a single message, no JSONata, etc.).

**Note:** The Sort node is based on the full Node-RED implementation with a few changes to take advantage of the `nodered2mcu` preprocessor. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

## Batch

<img class="node" src="../images/nodes/batch.png" width="112" alt="batch node"/>

- [X] Everything

See [Batch documentation](https://flowfuse.com/docs/node-red/core-nodes/sequence/batch/) on FlowFuse.

**Note:** The Batch node is based on the full Node-RED implementation with some optimizations. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).
