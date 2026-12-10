# Internals

How Node-RED MCU Edition works, for those who want to extend it or contribute to it.

- [How Flows Are Built](./transform.md) explains the conversion of Node-RED flows to JavaScript
- [Creating Nodes](./creating-nodes.md) explains how to write a node for the MCU, and how to run one written for Node-RED
- [Manifests](./manifests.md) explains how nodes and flows add to the build
- [Runtime Notes](./runtime.md) describes parts of the implementation
- [Testing](./testing.md) describes the test suites

## Design

Node-RED MCU Edition is a unique implementation of Node-RED, not a port. MCUs have much less RAM, much less CPU power, and a relatively simple RTOS instead of a Unix-style OS. As a result, they require a very different implementation.

- **Standard JavaScript**. The implementation is standard JavaScript running in the Moddable SDK runtime. This is essential because the Node-RED runtime is itself implemented in JavaScript and makes JavaScript accessible to developers through the Function node.
- **ECMA-419**. The [ECMA-419](https://419.ecma-international.org) standard, the ECMAScript® Embedded Systems API Specification, is used for I/O such as access to pin hardware and networking. Its capabilities are often a direct match for the runtime needs of Node-RED.
- **Build-time work**. What can be decided from the flows is decided when they are built, by `nodered2mcu`. The runtime stays small.
- **No changes to Node-RED**. The editor and the flow format are those of Node-RED.

This effort was helped greatly by Node-RED's small, well-designed core architecture. That simplicity minimizes what needed to be implemented to execute the nodes and flows. Node-RED achieves its richness through the addition of nodes on top of its core architecture. This minimal and modular approach is well suited to MCUs which are designed to be capable enough to do useful work, not to be a scalable, general-purpose computing device.

## Source

| | |
| :--- | :--- |
| [`nodered.js`](https://github.com/phoddie/node-red-mcu/blob/main/nodered.js) | The runtime, with the nodes built into it |
| [`nodes`](https://github.com/phoddie/node-red-mcu/tree/main/nodes) | The other nodes |
| [`node_types.json`](https://github.com/phoddie/node-red-mcu/blob/main/node_types.json) | Map from node type to manifest |
| [`main.js`](https://github.com/phoddie/node-red-mcu/blob/main/main.js) | Starts the flows |
| [`nodered2mcu`](https://github.com/Moddable-OpenSource/moddable/blob/public/tools/nodered2mcu.js) | Converts flows to JavaScript. Part of the Moddable SDK |

## Documentation

This documentation is in the [`docs`](https://github.com/phoddie/node-red-mcu/tree/main/docs) directory, in Markdown. The site is built with [VitePress](https://vitepress.dev).

```
cd docs
npm install
npm run dev
```

The Boards, Sensors, and Clocks pages are generated from [`database.json`](https://github.com/phoddie/node-red-mcu/blob/main/nodes/mcu/resources/database.json), the database used by the Sensor and Clock nodes in the editor. Don't edit them. `npm run generate` updates them.

## Contributing

Contributions are welcome. Here are some ways to help.

- Give it a try. Share what you find – what works and what doesn't
- Implement missing features of the nodes
- Implement additional nodes
- Implement nodes for features of the hardware using ECMA-419
- Help improve the documentation

Please open an issue or submit a pull request on the [repository](https://github.com/phoddie/node-red-mcu) on GitHub.

## Thank You

This project was motivated by an extended conversation with [Nick O'Leary](https://github.com/knolleary) who patiently explained Node-RED to me at OpenJS World 2022. That clear and patient discussion gave me grounding to begin this effort.

The [MCU plugin](https://github.com/ralphwetzel/node-red-mcu-plugin) by [Ralph Wetzel](https://github.com/ralphwetzel) integrated Node-RED MCU Edition into the Node-RED editor. This let's developers do everything in one place. It also means that the Node-RED debugging features like logs, node status indicators, and the Inject node's button work on Node-RED MCU edition too. Very cool.

Thank you to Ayachika Kitazaki, Masahiro Shioji, and Yasushi Tauchi for their outstanding book "[はじめてのNode-RED MCU Edition: ビジュアルプログラミングでマイコンを動かそう!](https://www.amazon.sg/はじめてのNode-RED-MCU-ビジュアルプログラミングでマイコンを動かそう-I-BOOKS/dp/4777522490)." Their many suggestions, bug reports, and PRs have made Node-RED MCU Edition better in countless ways.

And finally, thank you to the many members of the Node-RED community for their sharing their advice and reporting their issues. When this project began, I knew absolutely nothing about Node-RED. The patience and generosity of many individuals helped move this project from a wild idea to a solid reality.
