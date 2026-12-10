# Testing

Node-RED MCU Edition is tested against Node-RED. The same test flows run unchanged on desktop Node-RED and on the MCU, so Node-RED serves as the reference for expected behavior.

The tests are in the [`tests`](https://github.com/phoddie/node-red-mcu/tree/main/tests) directory. Its [readme](https://github.com/phoddie/node-red-mcu/blob/main/tests/README.md) explains how to set up and run them. This page is an overview.

## Test Nodes

Test flows are built with four nodes, in [`nodes/test`](https://github.com/phoddie/node-red-mcu/tree/main/nodes/test). A test is a chain of messages, not a schedule. Each test starts when the previous one completes.

| Node | Purpose |
| :--- | :--- |
| **test** | Starts a test when a message arrives. Sends a message to the nodes under test, waits for one outcome or its timeout, then starts the next test |
| **assert** | Compares a message property to an expected value. Reports to the test |
| **expect error** | Wired from a Catch node. Reports the error to the test |
| **test summary** | Wired after the last test. Reports passed, failed, and not-run tests |

Where the MCU deliberately differs from Node-RED, the test node records it with its "On MCU" property. The difference is then part of the test, not a failure.

## Suites

| Suite | Covers |
| :--- | :--- |
| `core` | Nodes built into the runtime: inject, function, switch, change, range, filter, json, link, catch, status, complete, debug |
| `function` | delay, trigger, template |
| `sequence` | split, join, sort, batch |
| `csv`, `xml`, `yaml`, `html` | The parser nodes |
| `context` | Node, flow, and global context, in the memory and file stores |
| `files` | File Write, File Read |
| `http`, `httpserver` | HTTP Request, HTTP In, and HTTP Response |
| `mqtt` | MQTT In, MQTT Out, and the MQTT broker configuration, including TLS and MQTT over WebSocket |
| `websocket` | WebSocket In, WebSocket Out, client, and listener |
| `tcp`, `udp`, `udp-multicast` | TCP and UDP nodes |
| `crossflow` | What spans flows and groups: links, environment variables, and scoped Catch and Status nodes |
| `weather` | The OpenWeatherMap node against the real service |
| `mcu`, `mcu-feather` | The MCU nodes, on a Moddable Six and on a Zephyr board |
| `serial` | The serial nodes over UART and Bluetooth LE, on two boards |

A test server provides the HTTP, MQTT, WebSocket, TCP, and UDP services that the network suites use.

## Running

On desktop Node-RED, the reference.

```
cd tests
npm install
npm test
```

On the MCU, build a suite's flows with `mcconfig`. The results are traced to `xsbug`: one line per test and a summary.

## Adding Tests

When changing a node, add tests for the change and run the suite on Node-RED first. If the tests pass there, they describe what Node-RED does. Then run them on the MCU.
