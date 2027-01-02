# Node-RED MCU Edition tests

Test flows that run on both desktop Node-RED (the reference) and Node-RED MCU Edition, built with the test nodes in [`nodes/test`](../nodes/test/readme.md).

| Suite | Covers |
| :--- | :--- |
| `files` | File Write, File Read |
| `context` | node, flow, and global context; memory and "file" stores |
| `core` | nodes built into `nodered.js`: inject, function, switch, change, range, rbe, json, link, catch, status, complete, debug (its status and completion); `Buffer.from` and Buffer `toString` |
| `function` | delay, trigger, template |
| `sequence` | split, join, sort, batch |
| `csv` | CSV node in RFC 4180 mode (the default for new nodes since Node-RED 4) and in legacy mode: CSV to object (headers, quoting, line endings, empty cells, numbers, skipped lines, split files, array sequences) and object to CSV (templates, header rows, `msg.columns`, `msg.reset`) |
| `xml` | XML node: XML to object, object to XML, `msg.options` |
| `yaml` | YAML node: YAML to object, object to YAML |
| `html` | HTML node: return values, CSS selectors, document parsing, one message per match, properties, and the recorded differences from Node-RED 5 (cheerio 1.2.0 with htmlparser2 on the MCU, rc.10 with parse5 on Node-RED) |
| `http` | HTTP Request, against the test server |
| `httpserver` | HTTP In and HTTP Response, called by the flow's own HTTP Request nodes |
| `mqtt` | MQTT In, MQTT Out, and the MQTT broker configuration (including TLS, and MQTT over WebSocket with `ws:` and `wss:` URLs), against the test server's MQTT broker |
| `websocket` | WebSocket In, WebSocket Out, websocket-client (including TLS) against the test server, and websocket-listener |
| `tcp` | TCP In and TCP Out (client, server, reply), on loopback within the flow and against the test server's TCP service |
| `udp` | UDP In and UDP Out, on loopback within the flow |
| `udp-multicast` | UDP Out sending to a multicast group and UDP In listening to one. Needs a responder on another device that echoes the group's messages: the test server for a board, or a board running `udp-multicast/responder/flows.json` for desktop Node-RED or the simulator. Run only one responder that can hear the sender. See [Test server](#test-server). Runs only when named (`npm test -- udp-multicast`). |
| `crossflow` | what spans flows and groups: link and link call across flows, link call to a target found by `msg.target` (by ID or name, and its errors), environment variables (flow, global from `global-config`, group, nested group, `NR_FLOW_NAME`, `NR_GROUP_NAME`), flow-wide and group-scoped Catch and Status, a websocket-listener and websocket-client shared by flows, and a disabled flow |
| `weather` | the OpenWeatherMap query node against the real service: current weather and forecast by configured city, `msg.location` city and country, and latitude and longitude; errors for an unknown city, a rejected API key, and an out-of-range latitude. Needs internet access and an OpenWeatherMap API key: copy `weather/flows_cred_mcu.example.json` to `weather/flows_cred_mcu.json` (ignored by git) and replace `YOUR_OPENWEATHERMAP_API_KEY` with your key. Runs only when named (`npm test -- weather`). |
| `library` | nodes from the Node-RED library. display property: the status it shows for a configured property (nested, in brackets, missing) and for `msg.property`, with date and time; the message it passes on; and the recorded difference from Node-RED 5 (a nested property in `msg.property`) |
| `mcu` | the MCU nodes (I²C, digital, PWM, analog, NeoPixels, clock, sensor, pulse count, pulse width) and the `rpi-gpio` and `rpi-neopixels` conversions, on a Moddable Six with nothing attached. Node-RED MCU Edition only: build with `-p esp32/moddable_six`. The flow's description lists the pins it uses. |
| `mcu-feather` | the MCU nodes that the Adafruit Feather ESP32-S3 TFT supports on Zephyr (I²C, digital, clock, sensor), with nothing attached. Pins are given as port/pin (`gpio0/13`), as Zephyr names its GPIO ports. Node-RED MCU Edition only: build with `-p zephyr/adafruit_feather_esp32s3_tft`. The flow's description lists the pins it uses. |
| `serial/` | the serial nodes (serial port, in, out, request, control) over UART or Bluetooth LE, on two boards. Generated for a transport, rather than stored: see [Serial](#serial). |

## Setup

```
cd tests
npm install
```

This installs desktop Node-RED 5, the reference, and the libraries the test server uses. Node-RED 5 requires Node.js 22.9 or later.

## Running on desktop Node-RED

```
npm test                 # every suite
npm test -- http files   # some suites
```

`run.js` starts the test server, runs each suite on Node-RED in a new temporary user directory, and prints its summary. It exits non-zero if any suite does not pass.

## Running on Node-RED MCU Edition

The suites are designed to be built with `mcconfig`, not run from the Node-RED editor with the MCU plugin. The plugin cannot set all the build options the suites need (see [Running on a device](#running-on-a-device)).

Build the suite's `flows.json` (for example, point the `nodered2mcu` source in the project's `manifest.json` at `tests/http/flows`). For suites that use the network, start the test server first:

```
npm run server
```

The results are traced to xsbug: one line per test, a summary, and one `NR_TEST` line with all results as JSON.

### Running on a device

- **Test server host.** The network flows reach the test server by the local (mDNS) name of the computer running it, `jphair2026.local`, which resolves both on that computer and on the device. To use another computer, replace that name in the flows: the `HOST` environment variable on the `http` tab, the broker and websocket-client configuration nodes of the `mqtt` and `websocket` flows, and the TCP In node named "test server TCP" in the `tcp` flow. The server certificate's subject alternative names must include the name (see `server/make-certs.sh`).
- **Build settings.** The suites need more than the default configuration. The project's `manifest.json` has the settings for two devices in its `platforms` section, so that each applies only when building for that device:

	```json
	"platforms": {
		"esp32/moddable_six": {
			"creation": {
				"static": 0,
				"chunk": {"initial": 630784, "incremental": 0},
				"heap": {"initial": 39424, "incremental": 0},
				"stack": 768,
				"nativeStack": 65536
			},
			"esp32Config": {
				"CONFIG_LWIP_MAX_ACTIVE_TCP": "32",
				"CONFIG_LWIP_MAX_LISTENING_TCP": "16"
			}
		},
		"zephyr/adafruit_feather_esp32s3_tft": {
			"creation": {
				"static": 0,
				"chunk": {"initial": 262144, "incremental": 32768},
				"heap": {"initial": 16384, "incremental": 2048},
				"nativeStack": 65536
			},
			"zephyrConfig": {
				"CONFIG_NET_MAX_CONTEXTS": "48",
				"CONFIG_NET_MAX_CONN": "48"
			}
		}
	},
	"defines": {"task": {"queueLength": 64}}
	```

	- `creation`: the larger flows need more memory and stack. The initial chunk and heap sizes are large so that the VM does not collect garbage over and over while a flow starts up. On the Feather, which has 2 MB of PSRAM, the chunk and slot heaps are allocated there when internal RAM is short, and frequent collections there are slow enough that DNS lookups time out.
	- `nativeStack`: the stack of the thread that runs the VM. The garbage collector's mark phase recurses as deep as the object graph, and the `core` flow needs more than 32 KB (Zephyr's default is 8 KB).
	- `CONFIG_LWIP_MAX_ACTIVE_TCP`: the `websocket` and `mqtt` flows open 20 or more connections at once, more than lwIP allows by default (8 on ESP32, 16 on other ESP32 targets).
	- `CONFIG_LWIP_MAX_LISTENING_TCP`: the `tcp` flow has 10 TCP servers, more than lwIP allows by default on ESP32 (4).
	- `CONFIG_NET_MAX_CONTEXTS` and `CONFIG_NET_MAX_CONN`: Zephyr's limits on sockets (6) and on the connections that receive data (4) cover TCP and UDP together, including listening sockets, DNS lookups, and both ends of a connection over loopback (`127.0.0.1`). The `tcp` flow's servers and the clients that connect to them need more than 32.
	- `queueLength`: at startup, many sockets post events while the VM is busy with TLS handshakes. In a debug build, posting to a full message queue (10 by default) times out, and a socket whose event is dropped stops reporting. A longer queue avoids that.

	On Zephyr, pass the Wi-Fi credentials to `mcconfig`, for example `mcconfig -d -m -p zephyr/adafruit_feather_esp32s3_tft ssid="My Network" password=secret`. Set `DEBUGGER_PORT` to the board's serial port so that the debugger connects to it.
- **Expected failures.** The "Server Name from tls-config" tests that connect by IP address (one each in `mqtt` and `websocket`) use `127.0.0.1`, which on a device is the device itself, so they fail there.

## Serial

The serial suites test the serial nodes of Node-RED MCU Edition against [node-red-node-serialport](https://flows.nodered.org/node/node-red-node-serialport), the desktop reference. Board A runs a suite; board B runs a responder flow that replies to it over the serial connection. [`serial/make-suites.py`](serial/make-suites.py) generates both, for a transport, and lists the responder's commands.

| Suite | Covers |
| :--- | :--- |
| `serial` | requests (text, UTF-8, JSON, binary, a 900 byte reply, queued requests, timeout), serial in (unsolicited and late replies), serial out, control (query, disable, enable, baud rate) |
| `serial-time` | splitting input after a time from the first byte, for serial in and serial request |
| `serial-interbyte` | splitting input after a silence |
| `serial-count` | splitting input by byte count, and `msg.count` on a request |
| `serial-char` | splitting input after a character given in hex, with binary output |
| `serial-waitfor` | messages that begin with a start character, dropping what is before it |

Each suite starts by syncing: it sends `sync n` until a reply to one arrives. Then the input-mode suites reopen the port so that their input starts empty. What arrived before, such as line noise or the other board's boot output, does not affect the tests.

### On desktop Node-RED

```
npm run serial                    # every suite
npm run serial -- serial-time     # some suites
```

[`serial/run-desktop.js`](serial/run-desktop.js) generates the suites for the two ends of a pair of pseudo-terminals connected like a null-modem cable, which [`serial/pty-bridge.py`](serial/pty-bridge.py) creates, and runs each suite with its responder in one Node-RED. It needs Python 3. On macOS, serialport does not see pseudo-terminals become readable, so [`serial/pty-poll.js`](serial/pty-poll.js) is preloaded to retry reads instead.

### On Node-RED MCU Edition

```
python3 serial/make-suites.py <dir> uart|uart-pins|zephyr-uart|ble|ble-reverse
```

| Transport | |
| :--- | :--- |
| `uart` | `device.serial.default` on both boards |
| `uart-pins` | the Pins option, with UART1 transmitting on GPIO 4 and receiving on GPIO 5 on both boards (`PINS` in `make-suites.py`) |
| `zephyr-uart` | board A on Zephyr with the bus `usart6` (on a Nucleo-F413ZH, D1 transmits and D0 receives), board B with the Pins option of `uart-pins` |
| `ble` | Bluetooth LE: board A is the central, board B the peripheral |
| `ble-reverse` | Bluetooth LE: board A is the peripheral, board B the central |

For UART, connect each board's transmit pin to the other's receive pin, and connect the grounds.

1. Build `<dir>/serial-responder` for board B. The responder reports nothing, so a release build is enough.
2. Build each `<dir>/<suite>` for board A, as for the other suites. The results are traced to xsbug.

Board B keeps running the responder for all of A's suites. The `serial` suite changes the baud rate of both boards and restores it at its end, so restart board B if a run of `serial` is interrupted.

On a Moddable Six, `device.serial.default` uses GPIO 43 and 44, which are also the pins of UART0, the console. Each board's boot output therefore reaches the other board, which is why the suites sync first. GPIO 4 and 5, used by `uart-pins`, are shared with the touch controller's I²C bus, which is idle in a build without Piu.

## Running a suite again

Each suite runs once when its flow starts: its "run tests" Inject node fires at startup. To run it again, restart the device, or deploy the flow again on desktop Node-RED. Clicking the Inject node's button in the editor runs the suite again, but some tests then fail. Nodes such as Split (stream mode), Join, and Batch keep state between messages, so the second run starts with what the first run left behind.

## Flows as the editor saves them

The suites' flows are generated, not saved by the Node-RED editor. The editor writes only the properties each node type declares, fills in properties when a node's edit dialog is used, and changes as Node-RED versions change. [`export.js`](export.js) loads each suite into the desktop editor, in headless Chrome, and writes the flows as the editor exports them:

```
node export.js --out <dir>              # load and export
node export.js --out <dir> --edit       # also open each node's edit dialog and close it with Done
NODE_RED_JS=<path to red.js> node export.js --out <dir> --edit core   # as another Node-RED version's editor saves
```

It prints the properties the editor added, removed, or changed. Run the exported suites on desktop Node-RED with `TESTS_DIR=<dir> npm test`, and on the MCU by pointing the `nodered2mcu` source at `<dir>/<suite>/flows`. Node-RED runs in safe mode, so the flows do not run while they are in the editor. `CHROME` sets the browser (default: Google Chrome on macOS). Editing every node takes a while: about a minute for each hundred nodes.

The editor's text fields cannot hold a newline, so the suites give multi-line strings as JSON strings.

## Test server

[`server/server.js`](server/server.js) lists its ports and routes. The `http` flows read the host and ports from environment variables on their tab.

`server.js` skips a port that is already in use, so `run.js` can add services (for example, the MQTT broker) next to a test server that is already running.

The MQTT broker listens on ports 18883 (plain), 18884 (TLS), 18885 (TLS, client certificate required), 18886 (TLS, certificate only for `other.nrmcu-test.local`), and 18887 (user `nrmcu`, password `secret`). It holds one retained message, `nrmcu-test/retained` = `kept`. So that the flows can check what a client actually sent, it publishes JSON records on `nrmcu-meta/` topics: `nrmcu-meta/connect/<clientId>` (client id, keepalive, clean session, user name, protocol version, port, client certificate CN, ALPN), `nrmcu-meta/publish/<topic>` for each message a client publishes under `nrmcu-test/` (topic, QoS, retain, payload, and the publisher's connect record), and replies to requests published to `nrmcu-meta/request/<key>` (the latest connect record of a client, the latest publish record of a topic, or a message for the broker to publish). Retained messages that clients publish under `nrmcu-test/` are delivered but not stored, so one run does not affect the next. The `server.js` header has the details.

The TCP service on port 18890 sends `hello\n` when a client connects, then echoes what it receives. The `tcp` flows use it for TCP Out's reply mode, whose effect can only be seen if the other end answers; the rest of the `tcp` flows, and all of the `udp` flows, run on loopback within the flow.

The WebSocket endpoints are on every HTTP and HTTPS port: `/ws/describe` replies to each message with what it received, and `/ws/command` takes JSON commands (send a message, report the connection's details, close). `/mqtt` is MQTT over WebSocket, to the MQTT broker; a client's connect record gives its port as `ws:` and the HTTP service name, for example `ws:http`. The `server.js` header has the details.

The UDP multicast responder listens to group 239.255.78.77 on port 18895 and echoes each message, prefixed with `echo:`, to the group on port 18896. It answers only other devices: Node-RED's UDP Out (and the MCU's multicast sockets) turn off loopback, so a sender on the same computer never reaches it, and it ignores messages from its own computer, because a Wi-Fi access point may reflect a computer's multicast messages back to it. So the server is the responder for boards; for desktop Node-RED and the simulator, run the responder flow in `udp-multicast/responder` on a board (the server then hears nothing to answer). When the tests run on a board, the server and a board running the responder flow would both answer, echoing each message twice, so install something else on the responder board first. The computer running the server must allow local network access (on macOS, the Local Network permission of the app that starts it); without it, sending to the group fails with `EHOSTUNREACH`.

The `crossflow` flow's websocket-listener also runs on the flow's own HTTP server (port 18870), and its websocket-client connects to it at `127.0.0.1`, so it needs no test server either.

The `httpserver` flows' HTTP In nodes run on the flow's own HTTP server, and the flow's own HTTP Request nodes call them at `127.0.0.1:18870`, so they need no test server. The same is true of the `websocket` flows' listener: it runs on the flow's own HTTP server, and the flow's own clients connect to it at `127.0.0.1:18870`. On desktop Node-RED that is `run.js`'s `uiPort`; on the MCU, a `moddable_manifest` comment node in the flow sets the HTTP server's port with `config.noderedmcu.httpPort`.

The `mqtt` flows' broker host is in their mqtt-broker configuration nodes, and the `websocket` flows' server host is in their websocket-client configuration nodes. These are global, so they cannot use the tab's environment variables.

The certificates in `server/certs` are **for testing only**, including their committed private keys. [`server/make-certs.sh`](server/make-certs.sh) regenerates them; the flows' `flows_cred_mcu.json` files then need the new CA and client certificate.
