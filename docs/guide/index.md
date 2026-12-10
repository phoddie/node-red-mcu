# User Guide

Node-RED MCU Edition is designed to behave like Node-RED. Flows are created in the same editor with the same nodes, and what you know about Node-RED applies.

This guide covers what is specific to running flows on an MCU. It does not repeat the Node-RED documentation. Each topic gives a brief introduction and links to the [Node-RED User Guide](https://nodered.org/docs/user-guide/) for the rest.

## Background

- [Using Node-RED](./node-red.md) introduces the features of Node-RED and where each is documented
- [Using the Moddable SDK](./moddable-sdk.md) introduces the software that runs on the MCU and where it is documented

## Building

- [MCU Plugin](./plugin.md) builds flows from the Node-RED editor
- [Command Line](./mcconfig.md) builds flows with the Moddable SDK tools
- [Memory](./memory.md) explains how to give flows the memory they need
- [Mods](./mods.md) install flows in seconds, without rebuilding the firmware
- [OTA Updates](./ota.md) install new firmware over the network

## Flows

- [Function Node](./function.md) explains what JavaScript code can do on the MCU
- [Context](./context.md) stores data in memory and in flash
- [Environment Variables](./environment.md) are resolved when flows are built
- [Credentials](./credentials.md) are kept apart from flows
- [Network](./network.md) covers Wi-Fi, time, TLS, and servers
- [Dashboard](./dashboard.md) puts a user interface on the display of the MCU
- [Differences from Node-RED](./differences.md) lists what works differently, and what doesn't work
