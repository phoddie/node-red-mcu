# Storage Nodes

The nodes of the storage section of the Node-RED palette. Each node is documented in the Help tab of the Node-RED editor's sidebar. FlowFuse's [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/storage/) documentation has more detail and examples for most of them.

Files are stored in the file system of the MCU. The Moddable SDK guide [Files](https://moddable.com/guides/files/index) explains file systems on an MCU.

Binary data may be a `Uint8Array` as well as a `Buffer`. See [Differences from Node-RED](../guide/differences.md#javascript).

Implemented features are checked.

## File Write

<img class="node" src="../images/nodes/file.png" width="132" alt="write file node"/>

- [X] Filename from node, `msg.filename`, msg.*, flow.*, global.*, and environment variable
- [ ] Filename from JSONata expression
- [X] Encoding from node or message
- [X] Encodings: auto, UTF-8, binary, hex, Base64
- [X] Actions: append to file, overwrite file, delete file
- [X] Add newline to each payload
- [X] Create directory if doesn't exist

See [Write File documentation](https://flowfuse.com/docs/node-red/core-nodes/storage/write-file/) on FlowFuse.

Implemented using [ECMA-419 File storage](https://419.ecma-international.org/#storage-files).

## File Read

<img class="node" src="../images/nodes/file-in.png" width="132" alt="read file node"/>

- [X] Filename from node, `msg.filename`, msg.*, flow.*, global.*, and environment variable
- [ ] Filename from JSONata expression
- [X] Encodings: UTF-8, binary, hex, Base64
- [X] Read full file
- [X] Stream one line or buffer at a time
- [X] "Send message properties"
- [X] Report errors to Catch nodes
- [X] "Send message on error"

See [Read File documentation](https://flowfuse.com/docs/node-red/core-nodes/storage/read-file/) on FlowFuse.

Implemented using [ECMA-419 File storage](https://419.ecma-international.org/#storage-files).

## Watch

<img class="node" src="../images/nodes/watch.png" width="110" alt="watch node"/>

Not implemented. There are no other processes modifying files.
