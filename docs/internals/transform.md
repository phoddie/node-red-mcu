# How Flows Are Built

Node-RED describes flows in JSON. An MCU could interpret that JSON when it starts, as Node-RED does. Node-RED MCU Edition instead converts the JSON to JavaScript on your computer, when the flows are built. The MCU has less to do and less to store.

The tool that does this is `nodered2mcu`, part of the Moddable SDK. It runs as a step of the build.

1. `nodered2mcu` converts `flows.json` to a JavaScript module, `flows.js`
1. The Moddable SDK compiles the module to byte-code, with the runtime and the nodes the flows use
1. The firmware is linked and installed on the MCU. The flows are stored in flash

`nodered2mcu` also checks the flows. If a node uses a feature that is not implemented, it reports an error and the build stops.

The conversion from Node-RED JSON objects to JavaScript objects happens in two separate phases. The first phase happens while building a Node-RED MCU project; the second phase, while running the project.

The following sections look at some examples of the transform, starting from the Node-RED configuration of each object.

## HTTP Request
Here is a typical HTTP Request node.

<img src="../images/http-request-configure.png" width="400" alt="http request configure"/>

Node-RED generates this JSON for the HTTP Request.

```json
{
    "id": "b0bc5df11987f5b1",
    "type": "http request",
    "z": "8f44c46fbe03a48d",
    "name": "JSON Request",
    "method": "GET",
    "ret": "obj",
    "paytoqs": "ignore",
    "url": "",
    "tls": "",
    "persist": false,
    "proxy": "",
    "insecureHTTPParser": false,
    "authType": "",
    "senderr": true,
    "headers": [],
    "credentials": {},
    "x": 420,
    "y": 420,
    "wires": [
        [
            "601862f19774933c"
        ]
    ]
}
```

The `nodered2mcu` tool converts this JSON to two JavaScript calls. The first creates the node and adds it to the flow. The second, made after all the nodes of the flows have been created, initializes the node with a subset of the properties of the Node-RED generated JSON. Properties with default values, such as `paytoqs`, `proxy`, and `authType` here, are removed.

```js
createNode("http request", "b0bc5df11987f5b1", "JSON Request", flow);
...
node = nodes.next().value;	// http request - b0bc5df11987f5b1
start(node, {
	method: "GET",
	ret: "obj",
	url: "",
	tls: "",
	persist: false,
	senderr: true,
	credentials: {},
	wires: [["601862f19774933c"]],
});
```

The `start` function calls the node's `onStart` method with the configuration. If `onStart` throws an exception, `start` reports the error and sets the node's status.

This JavaScript is compiled into the Node-RED MCU Edition project and run on the device. The implementation of the `HTTPRequestNode` uses this JSON to implement the HTTP request. In this case, the URL for the HTTP request is provided by an Inject node. The next section shows the implementation of the inject.

## Inject
This Inject node is configured to send a URL to the HTTP Request node that its output is connected to.

<img src="../images/inject-configure.png" width="400" alt="inject configure"/>

Node-RED generates this JSON for the Inject node.

```json
{
    "id": "b0afa70581ce895a",
    "type": "inject",
    "z": "8f44c46fbe03a48d",
    "name": "GET httpbin/json",
    "props": [
        {
            "p": "url",
            "v": "httpbin.org/json",
            "vt": "str"
        }
    ],
    "repeat": "",
    "crontab": "",
    "once": true,
    "onceDelay": "6",
    "topic": "",
    "x": 190,
    "y": 420,
    "wires": [
        [
            "b0bc5df11987f5b1"
        ]
    ]
}
```
The `nodered2mcu` tool optimizes this JSON considerably by converting the data to two JavaScript functions.

```js
createNode("inject", "b0afa70581ce895a", "GET httpbin/json", flow);
...
node = nodes.next().value;	// inject - b0afa70581ce895a
start(node, {
	wires: [["b0bc5df11987f5b1"]],
	trigger: function () {
		const msg = {};
		msg.url = "httpbin.org/json";
		this.send(msg);
	},
	initialize: function () {
		Timer.set(() => this.trigger(), 6000);
	},
});
```

By converting JSON flows to JavaScript, `nodered2mcu` can include JavaScript functions in addition to JSON values. Here it creates a `trigger` function to perform the inject operation described by the JSON and an `initialize` function to set up a timer that invokes `trigger` after the initial delay. This optimization allows the Inject node to run more quickly than interpreting the JSON configuration on the MCU. It also tends to require less RAM.

## Change
Here is a typical Change node.

<img src="../images/change-configure.png" width="400" alt="change configure"/>

Node-RED generates this JSON for the Change node.

```json
{
    "id": "734223794d10f7cc",
    "type": "change",
    "z": "8f44c46fbe03a48d",
    "name": "",
    "rules": [
        {
            "t": "move",
            "p": "payload",
            "pt": "msg",
            "to": "DEBUGGER",
            "tot": "msg"
        },
        {
            "t": "set",
            "p": "one",
            "pt": "flow",
            "to": "one one one one",
            "tot": "str"
        }
    ],
    "action": "",
    "property": "",
    "from": "",
    "to": "",
    "reg": false,
    "x": 680,
    "y": 320,
    "wires": [
        [
            "e34b347db64fcdc8"
        ]
    ]
}
```

The `nodered2mcu` tool is able to reduce this large block of JSON to a JavaScript function of just a few lines. The `onMessage` function it generates is the implementation of the Change node's message handler, so there is no additional overhead in processing this node.

```js
createNode("change", "734223794d10f7cc", "", flow);
...
node = nodes.next().value;	// change - 734223794d10f7cc
start(node, {
	wires: [["e34b347db64fcdc8"]],
	onMessage: function (msg) {
		try {
			const temp = msg.payload;
			delete msg.payload;
			msg.DEBUGGER = temp;
		} catch {}
		{
			this.flow.set("one", "one one one one");
		}
		return msg;
	},
});
```

## More Optimizations

- Disabled nodes, disabled flows, and Comment nodes are removed
- Junction nodes are replaced by direct wires between their inputs and outputs
- Groups with no environment variables are removed
- Environment variables in node properties are replaced by their values
- Properties with default values are removed
- Complete, Catch, and Status nodes are [inverted](./runtime.md#complete-and-catch-nodes), so each node holds a list of the nodes to notify
