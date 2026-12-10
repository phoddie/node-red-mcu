# Third-Party Nodes

Nodes written by the community for Node-RED MCU Edition. Most add support for hardware, using modules of the Moddable SDK.

Install them from Manage palette in the Node-RED editor, like any other node. The MCU plugin includes them in the build.

> **Note**: These nodes are maintained by their authors. They are listed here to help you find them. Please share your suggestions, questions, and issue report with the authors directly.



## Display

| Package | |
| :--- | :--- |
| [@kitazaki/node-red-contrib-mcu-display-text](https://www.npmjs.com/package/@kitazaki/node-red-contrib-mcu-display-text) | Display text |
| [@kitazaki/node-red-contrib-mcu-display-image](https://www.npmjs.com/package/@kitazaki/node-red-contrib-mcu-display-image) | Display JPEG and PNG images |
| [@mshioji/node-red-contrib-mcu-draw-face](https://www.npmjs.com/package/@mshioji/node-red-contrib-mcu-draw-face) | Draw a face on the screen |

## Audio and Camera

| Package | |
| :--- | :--- |
| [@kitazaki/node-red-contrib-mcu-mp3](https://www.npmjs.com/package/@kitazaki/node-red-contrib-mcu-mp3) | MP3 player |
| [@kitazaki/node-red-contrib-mcu-camera](https://www.npmjs.com/package/@kitazaki/node-red-contrib-mcu-camera) | Camera |

## Hardware

| Package | |
| :--- | :--- |
| [@background404/node-red-contrib-mcu-servo](https://www.npmjs.com/package/@background404/node-red-contrib-mcu-servo) | Servo motor |
| [@background404/node-red-contrib-mcu-m5units](https://www.npmjs.com/package/@background404/node-red-contrib-mcu-m5units) | M5Stack Units |
| [@background404/node-red-contrib-mcu-mcp23017](https://www.npmjs.com/package/@background404/node-red-contrib-mcu-mcp23017) | MCP23017 I/O expander |
| [@background404/node-red-contrib-mcu-serial](https://www.npmjs.com/package/@background404/node-red-contrib-mcu-serial) | Serial communication. The [Serial nodes](./serial.md) are now part of the MCU nodes |

## Services

| Package | |
| :--- | :--- |
| [@kitazaki/node-red-contrib-mcu-openaistream](https://www.npmjs.com/package/@kitazaki/node-red-contrib-mcu-openaistream) | OpenAI streaming |
| [@kitazaki/node-red-contrib-mcu-elevenlabs](https://www.npmjs.com/package/@kitazaki/node-red-contrib-mcu-elevenlabs) | ElevenLabs |

## Flow Control

| Package | |
| :--- | :--- |
| [@ralphwetzel/node-red-mcu-gate](https://www.npmjs.com/package/@ralphwetzel/node-red-mcu-gate) | A gate that is open only when the flow runs on an MCU |

## Finding More

Search npm for the keyword [`node-red-mcu`](https://www.npmjs.com/search?q=keywords:node-red-mcu). Many packages use the prefix `node-red-contrib-mcu-`.

## Nodes Written for Node-RED

A node written for Node-RED may run on the MCU if it doesn't depend on Node.js. The [Compatibility Node](../internals/creating-nodes.md#compatibility-node) runs it. Nodes that use Node.js modules, or npm packages that do, need to be adapted. Several of the nodes in Node-RED MCU Edition were adapted this way, e.g. CSV, Delay, and openweathermap.

## Adding Your Node

To write a node for Node-RED MCU Edition, see [Creating Nodes](../internals/creating-nodes.md). To list it here, add the keyword `node-red-mcu` to its `package.json` and open a pull request or issue on the [Node-RED MCU Edition repository](https://github.com/phoddie/node-red-mcu). Thank you!
