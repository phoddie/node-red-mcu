# Environment Variables

Environment variables keep configuration out of nodes. Define a value once, on a flow or a group, and use it by name wherever it is needed. To change a server name or a pin number, change it in one place.

Node-RED's [Using environment variables](https://nodered.org/docs/user-guide/environment-variables) explains how to define and use them. There are three ways to use one.

| Where | How |
| :--- | :--- |
| Any node property | `${NAME}` as the entire value, or within a string |
| Typed input, e.g. in the Inject and Change nodes | Select "env variable" as the type |
| Function node | `env.get("NAME")` |

## On the MCU

An MCU has no operating system environment. On the MCU, environment variables are those defined in the editor.

| Defined on | In the editor |
| :--- | :--- |
| Flow | Edit the flow's properties, Environment Variables |
| Group | Edit the group's properties, Environment Variables |
| All flows | User Settings, Environment |

A variable used in a node property with `${NAME}` is replaced by its value when the flows are built. It uses no memory on the MCU. Changing the value requires building again.

## Supported

- [X] In typed inputs
- [X] In Function node via `env.get()`
- [X] In nested groups
- [X] On Template node
- [X] On "[any node property](https://nodered.org/docs/user-guide/environment-variables)" (evaluated at build-time)
- [X] `$parent.` to access the variable of the enclosing group or flow
- [X] Built-ins: `NR_NODE_ID`, `NR_NODE_NAME`, `NR_NODE_PATH`, `NR_GROUP_ID`, `NR_GROUP_NAME`, `NR_FLOW_ID`, `NR_FLOW_NAME`
- [X] Variables of type string, number, boolean, JSON, and buffer
- [ ] Variables of type credential and environment variable
- [ ] Environment variables of the computer running Node-RED
- [ ] Subflow environment variables (subflows are not implemented)

Groups with no environment variables are eliminated at build-time.
