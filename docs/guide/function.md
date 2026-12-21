# Function Node

The Function node runs JavaScript code for each message it receives. Node-RED's [Using the Function node](https://nodered.org/docs/user-guide/writing-functions) explains how to write one: returning and sending messages, multiple outputs, logging, errors, status, and context. All of that works on the MCU.

What is different is where the code runs. In Node-RED, it runs in Node.js. On the MCU, it runs in the XS JavaScript engine of the Moddable SDK.

## The Same

- The JavaScript language. XS implements the latest ECMAScript standard
- `msg`, `node`, `context`, `flow`, `global`, and `env`
- `node.send()`, `node.done()`, `node.status()`, `node.error()`, `node.warn()`, and `node.log()`
- "On Start" and "On Message"
- Uncaught exceptions are reported to Catch nodes
- `Buffer`, `console.log()`, `setTimeout()`, and `setInterval()`

## Different

- **No Node.js**. There is no `require` and none of the Node.js built-in modules, such as `fs` and `os`. Use the modules of the Moddable SDK instead.
- **No npm modules**. Modules in the Setup tab are modules of the firmware, not modules installed from npm.
- **Strict mode**. Code always runs in strict mode. Assigning to a variable that has not been declared is an error.
- **"On Stop" only on restart**. Flows on the MCU stop only when the Restart node restarts the MCU. "On Stop" does not run when the MCU loses power or crashes.
- **Not there by default**. Some globals of Node-RED, such as `URL` and `URLSearchParams`, are modules. Add them in Setup to use them.

The [Function node reference](../nodes/function.md#function) lists the features that are not implemented.

## Using Modules

The Setup tab of the Function node has a list of modules to import. Each has a module name and a variable. On the MCU, the module name is the name of a module in the firmware.

For example, add the module `timer` with the variable `Timer` to use the Moddable SDK's `Timer` in the function.

```js
Timer.set(() => {
	node.send({payload: "one second later"});
}, 1000);
```

The module must be part of the build. Modules used by the runtime, such as `timer`, always are. Add others to the build with a `moddable_manifest` [Comment node](../internals/manifests.md#flows-providing-manifests) in the flow.

## Where to Learn More

The Moddable SDK [Guides](https://moddable.com/guides/) are short examples of common tasks. These are a good place to start.

| To | See |
| :--- | :--- |
| Work with binary data | [Binary Data](https://moddable.com/guides/binary/index) |
| Get and set the time | [Time](https://moddable.com/guides/time/index) |
| Use timers | [Time Callbacks](https://moddable.com/guides/callbacks/index) |
| Log for debugging | [Logging](https://moddable.com/guides/logging/index) |
| Store settings | [Key-Value Storage](https://moddable.com/guides/key-value/index) |
| Use less memory and run faster | [Optimizing Embedded JavaScript](https://moddable.com/guides/jsoptimization/index) |

[Using the Moddable SDK](./moddable-sdk.md) has more.

## Binary Data

Node-RED uses the Node.js `Buffer` for binary data. `Buffer` is a binary data container that predates the standard `Uint8Array`. In Node.js, a `Buffer` is now a `Uint8Array` with more methods. Node-RED MCU Edition provides limited support for `Buffer` for compatibility. Most nodes output a `Uint8Array`, and a few an `ArrayBuffer`. You can write scripts that work on both by wrapping the payload with `Buffer.from`. See [Differences from Node-RED](./differences.md#javascript).

```js
const buffer = Buffer.from(msg.payload);
```

## Efficiency

A Function node costs little on the MCU. Its code is compiled to byte-code when the flows are built and stored in flash, not RAM.

Many Function nodes can be replaced by a Change, Switch, or Range node. On the MCU, these are converted to JavaScript when the flows are built, so they are as fast as a Function node. Use whichever makes the flow easier to understand.
