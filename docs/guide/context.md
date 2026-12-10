# Context

Node-RED uses [context](https://nodered.org/docs/user-guide/context) "to store information that can be shared between different nodes without using the messages that pass through a flow."

There are three scopes of context.

| Scope | Shared by |
| :--- | :--- |
| Node | One node |
| Flow | All nodes of a flow (a tab of the editor) |
| Global | All nodes |

Context is used from the Function node with `context`, `flow`, and `global`, and without code from the Change, Inject, and Switch nodes. For example, a Change node can set `flow.count` and a Switch node on the same flow can route messages by its value.

Node-RED's [Working with context](https://nodered.org/docs/user-guide/context) has the details. This page describes what is specific to the MCU.

## Context Stores

A context store is where context is kept. Node-RED MCU Edition has two.

| Store | |
| :--- | :--- |
| Memory | Kept in RAM. Lost when the MCU restarts. The default. |
| File | Kept in flash. Persists across restarts. |

Both may be used in a single project. Use of any other store generates an error.

Node-RED has only the memory store until another is added in its [settings file](https://nodered.org/docs/user-guide/context#context-stores). To select the file store in the editor, add a store named `file`.

```js
contextStorage: {
	default: { module: "memory" },
	file: { module: "localfilesystem" }
}
```

The name matters. Node-RED MCU Edition uses its file store for the store named `file`.

## Memory Context

Memory-based contexts are stored in-memory using a JavaScript `Map`. This gives a consistent behavior with full Node-RED. Memory-based contexts use memory and are not persisted across runs.

## File Context

File contexts are stored using the [ECMA-419 Key-Value](https://419.ecma-international.org/#storage-keyvalue) module of the Moddable SDK. This provides reliable, persistent storage across a variety of MCU families. Data is stored in non-volatile flash memory. Most implementations guarantee that if power is lost while updating the Key-Value storage, they will not be corrupted. Because of the resource constraints of microcontrollers, there are some constraints to be aware of.

- Total storage space for file-based context data is limited. The size varies by device and is sometimes configurable. The ESP8266 has just 4 KB of space for context data.
- The size of each individual context data item is also limited by the implementation. Earlier versions of ESP-IDF, for example, limited each item to no more than 64 bytes.
- Context data is not reset when changing flows. With limited storage space, this can eventually lead to out-of-storage errors. Erasing the device's flash is the most reliable way to fully reset the Key-Value store.
- Global context data is stored using the same domain for all flows. This is convenient if several different projects want to share the same context data.
- Currently supported data types for storing in file-based context data are: number, string, boolean, Buffer, and JSON. Because of the size limits noted above, use of JSON is generally discouraged.
- Setting a context value to `undefined` deletes the value. This behavior is consistent with full Node-RED.
- File-based context data is stored in flash memory which has a limited number of write cycles. Updating file-based context data too frequently (e.g. once a second) will eventually wear-out your flash memory. Encountering this problem is rare but real.
- The values of file-based context data use no memory except when in use.

Despite these warnings, file-based context data works well when used within their constraints: limit the number of pieces of context data stored, keep each as small as practical, and update them infrequently.

## Limits

These parts of the context API are not implemented. Each reports an error.

- Property paths in a key, e.g. `flow.get("settings.color")`. Get the object and then its property
- An array of keys, e.g. `flow.get(["a", "b"])`
- Callbacks, for asynchronous stores

## Alternatives

An alternative to using file-based contexts is to use File Read and File Write nodes to store state. This is more effort because it foregoes the convenience of the file-based context's integration with the Change and Inject nodes and context APIs provided by the Function node.

The Moddable SDK guide [Key-Value Storage](https://moddable.com/guides/key-value/index) explains the storage that file contexts are built on.
