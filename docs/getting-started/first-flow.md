# First Flow

This flow sends a message once every five seconds. It runs in the Moddable SDK simulator, so no MCU is needed.

> **Note**: The simulator runs Node-RED MCU Edition on macOS and Linux. On Windows, skip ahead to [Run on a Device](./device.md).

## Create the Flow

Drag an Inject node and a Debug node into the workspace and connect them. Set the Inject node to send the string `Hello from the MCU` and to repeat at an interval of 5 seconds.

<img src="../images/flow-hello.png" width="464" alt="Inject node connected to Debug node"/>

Or import the flow. From the Node-RED menu, select Import and paste this JSON.

```json
[
    {
        "id": "a1f0c3d2e4b5a601",
        "type": "tab",
        "label": "Hello MCU"
    },
    {
        "id": "a1f0c3d2e4b5a602",
        "type": "inject",
        "z": "a1f0c3d2e4b5a601",
        "name": "every 5 seconds",
        "props": [{"p": "payload"}],
        "repeat": "5",
        "once": true,
        "onceDelay": "1",
        "payload": "Hello from the MCU",
        "payloadType": "str",
        "x": 160,
        "y": 80,
        "wires": [["a1f0c3d2e4b5a603"]]
    },
    {
        "id": "a1f0c3d2e4b5a603",
        "type": "debug",
        "z": "a1f0c3d2e4b5a601",
        "name": "hello",
        "active": true,
        "tosidebar": true,
        "complete": "payload",
        "targetType": "msg",
        "x": 370,
        "y": 80,
        "wires": []
    }
]
```

If you are new to Node-RED, [Creating your first flow](https://nodered.org/docs/tutorials/first-flow) explains how to add, configure, and connect nodes.

## Select the Flow

1. Open the MCU panel by selecting the MCU tab (the chip icon) of the sidebar
1. Under "Flows to build for MCU", check the flow
1. Select Deploy

<img src="../images/editor-mcu-panel.png" width="760" alt="The MCU panel with the flow selected"/>

Deploy does not start the flow. A flow selected for the MCU is in stand-by in Node-RED, waiting for the MCU to connect. To run the flow in Node-RED again, uncheck it and deploy.

## Build

1. Under "MCU Build Configurations", select "Add config..."
1. Set the first menu to Simulator
1. Set the second menu to the device to simulate
1. Select Build

The Console Monitor tab of the MCU panel shows the progress of the build. The first build takes the longest.

## Run

When the build completes, the simulator opens and the flow starts. Every five seconds, the Debug sidebar of the Node-RED editor shows `Hello from the MCU`.

The flow is running in the simulator, not in Node-RED. The editor is connected to it.

Select the button of the Inject node in the editor to send its message now.

## Change the Flow

To change a flow, edit it in the editor, Deploy, and Build again.

## Next

[Run on a Device](./device.md).
