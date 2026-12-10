# Memory

Memory is one of the key constraints of an MCU. A computer running Node-RED has gigabytes of RAM. An MCU has kilobytes, and the amount available to your flows is decided when the firmware is built.

The defaults work for many flows. When they don't, you'll need to adjust the creation parameters of the JavaScript virtual machine. Getting them right can be the difference between a flow that fails to run and one that runs really well. There is no rule that fits every flow and every MCU, so this page explains how to measure and what to try.

## How Memory Is Divided

The XS JavaScript engine keeps the memory of your flows in three areas.

| Area | Holds | Unit |
| :--- | :--- | :--- |
| Slots | Objects, properties, numbers, and other values | Slots, each 16 bytes |
| Chunks | Strings, buffers, and other data of variable size | Bytes |
| Stack | Function calls in progress | Slots, each 16 bytes |

The memory that remains is system memory. Wi-Fi, Bluetooth LE, and the display take what they need from it.

There are two ways to lay out the three areas. Which is used depends on the MCU.

- **One block**. A single block of memory holds the stack, the slots, and the chunks. Slots and chunks start small and grow in increments until the block is full. ESP8266, Raspberry Pi Pico, nRF52, and Gecko Series 2 use this
- **Separate pools**. The stack, the slots, and the chunks are each allocated separately. Mmost ESP32 boards have  a fixed size pool that doesn't grow.

## Creation Parameters

| Property | |
| :--- | :--- |
| `static` | Size of the one block, in bytes. `0` for separate pools |
| `chunk.initial` | Starting size of chunks, in bytes |
| `chunk.incremental` | Amount to add when chunks are full, in bytes. `0` to not grow |
| `heap.initial` | Starting number of slots |
| `heap.incremental` | Number of slots to add when slots are full. `0` to not grow |
| `stack` | Size of the JavaScript stack, in slots |
| `nativeStack` | Size of the stack for native code, in bytes. `0` or omitted for the default of the MCU |

These are the values Node-RED MCU Edition uses when you don't provide any.

| MCU | `static` | Chunks | Slots | `stack` |
| :--- | :--- | :--- | :--- | :--- |
| ESP32 | `0` | 78848, fixed | 4928, fixed | 600 |
| ESP8266 | 37888 | 1536, grows by 512 | 512, grows by 64 | 384 |
| Raspberry Pi Pico | 131072 | 1536, grows by 512 | 512, grows by 64 | 600 |
| nRF52 | 131072 | 32768, grows by 1024 | 2048, grows by 64 | 600 |

On ESP32 that is 77 KB of chunks, 77 KB of slots, and a stack of about 10 KB. A board may have its own values.

The Moddable SDK documentation of [`creation`](https://moddable.com/documentation/tools/manifest#creation) has the details of each property.

## Measuring

Measure before changing anything. Build a debug build with the Debug Target set to `xsbug`. The Instruments panel of [`xsbug`](https://moddable.com/documentation/xs/xsbug) updates the memory use each second.

<img src="../images/xsbug-instruments.png" width="360" alt="Instruments panel of xsbug, with a value and a graph for each instrument"/>

Each instrument has its latest value and a graph of recent values. These are the ones to watch:

| Instrument | |
| :--- | :--- |
| `Chunk used` | Bytes of chunks in use, and the current size of chunks |
| `Slot used` | Bytes of slots in use, and the current size of slots |
| `Stack used` | The deepest the stack was in the last second, and its size |
| `Garbage collections` | How many times the garbage collector ran in the last second |
| `System bytes free` | Bytes of system memory that are free. On the MCU only, not in the simulator |

In the image, the flow uses 65304 of 65536 bytes of chunks, 72224 of 131040 bytes of slots, and 15008 of 32768 bytes of stack.

Exercise the flows while you watch. What matters is the most each area uses, which is often at start up or when a large message arrives. The values drop when the garbage collector runs.

## Changing

The MCU plugin has two places to set creation parameters. In both, the value is a JSON object with the properties to change. The others keep their defaults. Build again to use the new values.

### For a Build Configuration

Set "Creation Params" in the build configuration. It is under "Show more options...". Use this for values that depend on the device, such as a board with more memory.

<img src="../images/creation-params.png" width="360" alt="Creation Params in a build configuration of the MCU plugin"/>

The field shows one line. Select "..." to edit a longer value.

```json
{
	"stack": 800,
	"chunk": {
		"initial": 98304
	}
}
```

Creation parameters are part of the firmware. They are not used when building a [mod](./mods.md), which runs with the memory of its host.

### For a Flow

Double-click the tab of a flow to edit its properties, and select "MCU: manifest.json". The tab is there for flows that are selected to build for the MCU. Put the values in a `creation` section. Use this for values the flow needs on any device. They are saved with the flow.

<img src="../images/flow-manifest.png" width="400" alt="The manifest.json tab of the flow properties, with a creation section"/>

When a build configuration and a flow set the same property, the value of the build configuration is used.

### Without the Plugin

A flow can carry its creation parameters in a `moddable_manifest` [Comment node](../internals/manifests.md#flows-providing-manifests). This works with the plugin and from the command line. It has precedence over the other two.

```json
{"creation": {"stack": 800}}
```

When building from the [command line](./mcconfig.md), you can also put a `creation` section in the manifest of the project.

## When Memory Runs Out

The JavaScript engine stops when it runs out of memory. A debug build reports the reason in the log of `xsbug` and stops in the debugger. A release build restarts the MCU. If a board with a release build restarts over and over, install a debug build to see why.

| Message | Cause | Try |
| :--- | :--- | :--- |
| `XS abort: memory full` | No room for more slots or chunks | See which of the two is full. Give it more |
| `XS abort: JavaScript stack overflow` | Function calls are nested too deeply | A larger `stack` |
| `XS abort: native stack overflow` | Native code needs more stack | A larger `nativeStack` |

## Practices

### Balance Slots and Chunks

On ESP32 the two pools are fixed, so a flow can run out of one while the other is half empty. A flow with many nodes and many small messages uses slots. A flow that moves large payloads uses chunks. If `Slot used` shows the slots are nearly full while `Chunk used` shows the chunks are not, move memory from one to the other. This takes 16 KB from chunks and gives it to slots.

```json
{
	"chunk": {
		"initial": 62464
	},
	"heap": {
		"initial": 5952
	}
}
```

Remember that `heap.initial` is a count of slots, and each slot is 16 bytes.

### Bigger Is Not Always Better

Memory given to JavaScript is taken from the system. If `System bytes free` gets too low, network connections fail and the MCU can become unstable. Check `System bytes free` while the flows use the network, and leave room.

If `static` is larger than the largest free block of memory, the flows cannot start.

### Use the Memory of the Board

Some ESP32 boards have megabytes of external memory, PSRAM. The default values don't use it. Moddable Six has 8 MB. This gives its flows 4 MB.

```json
{
	"static": 0,
	"chunk": {
		"initial": 2080768,
		"incremental": 0
	},
	"heap": {
		"initial": 130048,
		"incremental": 0
	},
	"stack": 2048
}
```

PSRAM is slower than the internal memory of the MCU, so performance will generally get better  if the virtual machine fits in internal RAM.

### Size the Stack

Messages are sent from node to node asynchronously, so a long chain of nodes does not use more stack. What uses stack is code that calls itself: a recursive function in a Function node, or parsing and copying data that is nested many levels deep. If `Stack used` is close to the size of the stack, raise `stack`. Going from 600 to 1024 costs about 7 KB.

### Grow in Larger Steps

Before slots and chunks grow, the garbage collector runs first. The default increments are small: 512 bytes of chunks, 64 slots. A flow that allocates memory quickly, e.g. one that receives a stream of data, can spend much of its time collecting garbage. If `Garbage collections` stays high, use larger increments.

```json
{
	"chunk": {
		"incremental": 4096
	},
	"heap": {
		"incremental": 512
	}
}
```

On a Gecko Series 2 MCU receiving data over Bluetooth LE, this change reduced garbage collections from about 190 a second to about 55.

### Start at the Right Size

Flows that start with small pools grow them one increment at a time, with a garbage collection each time. Once you know how much the flows use when running, set `chunk.initial` and `heap.initial` to about that. The flows start faster.

### Plan for the Largest Message

A payload is held in memory, in chunks. A 40 KB HTTP response needs 40 KB of free chunks, and more while it is converted, e.g. from a buffer to a string to an object. Size chunks for the largest message, or keep messages small. The File In node can send a file one line at a time.

### Check on the Device

The simulator is not a perfectly accurate representation of the device. A flow that runs in the simulator may not fit on the MCU. Measure on the device.

## Using Less

- Keep large data out of memory contexts. A [file context](./context.md#file-context) uses no memory except when in use
- Use `${NAME}` [environment variables](./environment.md) in node properties. They are replaced when the flows are built
- Disable flows that are not in use. Disabled nodes and flows are not built
- [Optimizing Embedded JavaScript](https://moddable.com/guides/jsoptimization/index) explains how to write Function nodes that use less memory
