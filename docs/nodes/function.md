# Function Nodes

The nodes of the function section of the Node-RED palette. Each node is documented in the Help tab of the Node-RED editor's sidebar. FlowFuse's [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/function/) documentation has more detail and examples for most of them. Node-RED's [The Core Nodes](https://nodered.org/docs/user-guide/nodes) introduces Function, Change, Switch, and Template.

Implemented features are checked.

## Function

<img class="node" src="../images/nodes/function.png" width="132" alt="function node"/>

- [X] "On Start" and "On Message" handlers
- [X] Access to Node context, flow context, and global context
- [X] Report uncaught exceptions to Catch nodes
- [X] Import modules (Setup)
- [X] `env.get()` to access flow's environment variables
- [X] "On Stop" (run by the Restart node before it restarts the MCU)
- [ ] When "On Start" returns Promise, queue received messages until ready
- [ ] Timeout
- [ ] `node.linkcall()`

See [Function documentation](https://flowfuse.com/docs/node-red/core-nodes/function/function/) on FlowFuse.

Function node implements support for calling `done()` if function's source code does not appear to do so. The check for the presence of `node.done()` is simpler than full Node-RED. Perhaps in the future Node-RED can export this setting in the flow so `nodered2mcu` doesn't need to try to duplicate it.

Some global variables available in Node-RED, such as `URL` and `URLSearchParams`, are not automatically available in Node-RED MCU Edition. To use them, import their modules using the modules list in the Function node's Setup tab.

## Switch

<img class="node" src="../images/nodes/switch.png" width="112" alt="switch node"/>

- [X] Multiple rules
- [X] "checking all rules"
- [X] "stopping after first match"
- [X] ==, !=, <, <=, >, >=, is between, is true, is false, is null, is not null, is of type, otherwise, has key
- [X] msg., flow., global.
- [X] "recreate message sequences"
- [X] env variable
- [x] is empty, is not empty
- [ ] contains, matches regexp, sequence rules, JSONata exp
- [ ] Property or rule value expression (JSONata)

See [Switch documentation](https://flowfuse.com/docs/node-red/core-nodes/function/switch/) on FlowFuse.

## Change

<img class="node" src="../images/nodes/change.png" width="132" alt="change node"/>

- [X] Delete property
- [X] Move property
- [X] Set property value (including "deep copy value")
- [X] Property values Boolean, timestamp, JSON, number, string, and buffer
- [X] Replace within property value 
- [X] msg., flow. and global. targets
- [X] Environment variable
- [ ] Property value expression

See [Change documentation](https://flowfuse.com/docs/node-red/core-nodes/function/change/) on FlowFuse.

## Range

<img class="node" src="../images/nodes/range.png" width="112" alt="range node"/>

- [X] Scale property value
- [X] Round to integer
- [X] Select property to map
- [X] Scale and limit
- [X] Scale and wrap

See [Range documentation](https://flowfuse.com/docs/node-red/core-nodes/function/range/) on FlowFuse.

## Template

<img class="node" src="../images/nodes/template.png" width="132" alt="template node"/>

- [X] Mustache template format
- [X] Plain text template format
- [X] Output as Plain text
- [X] Output as parsed JSON
- [X] msg.template
- [X] `env.*`, `flow.*`, `global.*` substitutions, including paths (`flow.obj.name`) and context stores (`flow[store].name`)
- [ ] Output as parsed YAML
- [ ] msg.* property (output always to msg.payload)

See [Template documentation](https://flowfuse.com/docs/node-red/core-nodes/function/template/) on FlowFuse.

The Template node uses the [mustache.js](https://github.com/janl/mustache.js) module.

## Delay

<img class="node" src="../images/nodes/delay.png" width="112" alt="delay node"/>

- [X] Everything

See [Delay documentation](https://flowfuse.com/docs/node-red/core-nodes/function/delay/) on FlowFuse.

**Note:** The Delay node is the full Node-RED implementation (with a small change to reduce its RAM footprint). This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

## Trigger

<img class="node" src="../images/nodes/trigger.png" width="112" alt="trigger node"/>

- [X] Everything...
- [ ] ...except async flow. and global. targets

See [Trigger documentation](https://flowfuse.com/docs/node-red/core-nodes/function/trigger/) on FlowFuse.

**Note:** The Trigger node is based on the full Node-RED implementation with a few changes to take advantage of the `nodered2mcu` preprocessor. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

## Filter

<img class="node" src="../images/nodes/rbe.png" width="112" alt="filter node"/>

- [X] "block unless value changes"
- [X] "block unless value changes (ignore initial value)"
- [X] "Block unless value change is greater or equal to"
- [X] "Block unless value change is greater than"
- [X] "Block if value change is greater or equal to"
- [X] "Block if value change is greater than"
- [X] Change by value or percentage, compared to the last input or last output value
- [X] Any message property
- [X] "Apply mode separately for each" message property
- [X] Reset with `msg.reset`
- [X] Deep object compare

See [Filter documentation](https://flowfuse.com/docs/node-red/core-nodes/function/filter/) on FlowFuse.

**Note:** The Filter node is based on the full Node-RED implementation with a few changes to take advantage of the `nodered2mcu` preprocessor.

## Exec

<img class="node" src="../images/nodes/exec.png" width="112" alt="exec node"/>

Not implemented. An MCU has no commands to run.

See [Exec documentation](https://flowfuse.com/docs/node-red/core-nodes/function/exec/) on FlowFuse.
