# Network Nodes

The nodes of the network section of the Node-RED palette, and the OpenWeatherMap node. Each node is documented in the Help tab of the Node-RED editor's sidebar. FlowFuse's [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/network/) documentation has more detail and examples for most of them. The [Node-RED Cookbook](https://cookbook.nodered.org) has recipes for HTTP and MQTT.

[Network](../guide/network.md) explains Wi-Fi, time, and TLS certificates on the MCU.

Binary data may be a `Uint8Array` as well as a `Buffer`. See [Differences from Node-RED](../guide/differences.md#javascript).

Implemented features are checked.

## MQTT In

<img class="node" src="../images/nodes/mqtt-in.png" width="110" alt="mqtt in node"/>

- [X] Subscribe to topic with QoS 0, 1, and 2
- [X] Payload formats: UTF-8, buffer, JSON, and Base64
- [X] Wildcards in topic
- [X] Payload format: auto-detect 
- [ ] Dynamic subscription

See [MQTT In documentation](https://flowfuse.com/docs/node-red/core-nodes/network/mqtt-in/) on FlowFuse.

## MQTT Out

<img class="node" src="../images/nodes/mqtt-out.png" width="130" alt="mqtt out node"/>

- [X] Data formats: number, string, object, buffer
- [X] Retain flag

See [MQTT Out documentation](https://flowfuse.com/docs/node-red/core-nodes/network/mqtt-out/) on FlowFuse.

## MQTT Broker

- [X] Broker URL and port number
- [X] Client ID (provides default if not specified)
- [X] Keep alive (defaults to 60 seconds)
- [X] Clean session flag (defaults to true)
- [X] User name and password credentials
- [X] Birth message
- [X] TLS (`mqtts`, with a TLS configuration)
- [X] Auto-connect
- [X] QoS 0, 1, and 2
- [X] Fragmented read and write
- [X] WebSocket (`ws` and `wss` URLs, `wss` with a TLS configuration)
- [ ] Close & will messages
- [ ] Protocol version 3.1 and 5 (always 3.1.1)
- [ ] Auto-connect off
- [ ] Session expiry (MQTT 5)

Implemented using [ECMA-419 MQTT Client](https://419.ecma-international.org/#mqtt-client-class-pattern). For `ws` and `wss` URLs, the MQTT Client connects using the [ECMA-419 WebSocket Client](https://419.ecma-international.org/#websocket-client).

## HTTP In

<img class="node" src="../images/nodes/http-in.png" width="110" alt="http in node"/>

- [X] Methods
- [X] URL
- [X] Matching params (e.g. `:name`) in URL
- [X] 404 on non-matching route
- [X] Request body parsing from `text/plain`, `application/json`, `application/x-www-form-urlencoded` to `msg.payload`
- [X] `msg.req.headers`, `msg.req.query`, and `msg.req.params`
- [X] Cookies in `msg.req.cookies`
- [ ] Accept file uploads
- [ ] Skip body parsing

See [HTTP In documentation](https://flowfuse.com/docs/node-red/core-nodes/network/http-in/) on FlowFuse.

> **Note**: The full Node-RED listens on port 1880; the Node-RED MCU Edition, on port 80. To use another port, set `config.noderedmcu.httpPort` in the project manifest, or in the flows with a `moddable_manifest` comment node (see [Manifests](../internals/manifests.md#flows-providing-manifests)):
>
> ```json
> {"config": {"noderedmcu": {"httpPort": 1880}}}
> ```

Implemented using `HTTPServer` based on [ECMA-419 HTTP Server](https://419.ecma-international.org/#http-server-class-pattern).

## HTTP Response

<img class="node" src="../images/nodes/http-response.png" width="170" alt="http response node"/>

- [X] Status code from node and `msg.statusCode`
- [X] Response headers from node and `msg.headers`
- [X] Response body from `msg.payload` – `string` as UTF-8, `ArrayBuffer` as binary, `TypedArray` as binary, other as JSON string
- [X] Cookies from `msg.cookies` (one cookie per response)

See [HTTP In documentation](https://flowfuse.com/docs/node-red/core-nodes/network/http-in/) on FlowFuse.

Implemented using `HTTPServer` based on [ECMA-419 HTTP Server](https://419.ecma-international.org/#http-server-class-pattern).

## HTTP Request

<img class="node" src="../images/nodes/http-request.png" width="152" alt="http request node"/>

- [X] Method (from Node or incoming message)
- [X] URL (from Node or incoming message, applies {{template}})
- [X] Request headers from node and incoming message
- [X] Payload: ignore, append to query-string parameters, send as request body
- [X] Enable connection keep-alive
- [X] Return (response body): UTF-8 string, binary buffer, parsed JSON object
- [X] Status in outgoing message
- [X] Response headers in outgoing message
- [X] Follows redirects, with `msg.responseUrl`
- [X] TLS, with a TLS configuration
- [X] Only send non-2xx responses to Catch node
- [ ] Send as request body with GET (the implementation uses `fetch`, and the Fetch standard does not allow a body with GET)
- [ ] `multipart/form-data` request body
- [ ] Use authentication
- [ ] Use proxy

See [HTTP Request documentation](https://flowfuse.com/docs/node-red/core-nodes/network/http-request/) on FlowFuse.

Implemented using `fetch` based on [ECMA-419 HTTP Client](https://419.ecma-international.org/#http-client-class-pattern).

## WebSocket In

<img class="node" src="../images/nodes/websocket-in.png" width="150" alt="websocket in node"/>

- [X] "Connect to"
- [X] "Listen on"

See [WebSocket documentation](https://flowfuse.com/docs/node-red/core-nodes/network/websocket/) on FlowFuse.

## WebSocket Out

<img class="node" src="../images/nodes/websocket-out.png" width="170" alt="websocket out node"/>

- [X] "Connect to"
- [X] "Listen on"

See [WebSocket documentation](https://flowfuse.com/docs/node-red/core-nodes/network/websocket/) on FlowFuse.

## WebSocket Client

- [X] Reconnects dropped connections
- [X] Subprotocol
- [X] Send/receive payload
- [X] Send/receive entire message
- [X] Updates status on connect & disconnect 
- [X] Send heartbeat (ping)
- [X] TLS, with a TLS configuration
- [ ] Headers

Implemented using HTML5 `WebSocket` based on [ECMA-419 WebSocket Client](https://419.ecma-international.org/#websocket-client).

## WebSocket Listener

- [X] Accepts multiple connections
- [X] Send/receive payload
- [X] Send/receive entire message
- [X] Reply to sender using `_session` or broadcast

Implemented using HTML5 `WebSocket` extensions in Moddable SDK and `HTTPServer` based on [ECMA-419 HTTP Server](https://419.ecma-international.org/#http-server-class-pattern).

## TCP In

<img class="node" src="../images/nodes/tcp-in.png" width="110" alt="tcp in node"/>

- [X] "Connect to"
- [X] "Listen on"
- [X] Output stream or single
- [X] Output String, Buffer, Base64
- [X] Split stream by delimiter
- [X] Re-attach delimiter
- [X] Topic
- [X] Status of "Connect to" connections
- [ ] TLS

See [TCP In documentation](https://flowfuse.com/docs/node-red/core-nodes/network/tcp-in/) on FlowFuse.

Implemented using ECMA-419 [`TCP`](https://419.ecma-international.org/#io-classes-tcp-socket) and [`Listener`](https://419.ecma-international.org/#io-classes-tcp-listener-socket) sockets.

## TCP Out

<img class="node" src="../images/nodes/tcp-out.png" width="130" alt="tcp out node"/>

- [X] "Connect to"
- [X] "Listen on"
- [X] "Reply to TCP"
- [X] "Close connection after each message is sent"
- [X] "Decode Base64 message"
- [X] Status of "Connect to" connections
- [ ] TLS

Implemented using ECMA-419 [`TCP`](https://419.ecma-international.org/#io-classes-tcp-socket) and [`Listener`](https://419.ecma-international.org/#io-classes-tcp-listener-socket) sockets.

## TCP Request

<img class="node" src="../images/nodes/tcp-request.png" width="152" alt="tcp request node"/>

Not yet

See [TCP In documentation](https://flowfuse.com/docs/node-red/core-nodes/network/tcp-in/) on FlowFuse.

## UDP In

<img class="node" src="../images/nodes/udp-in.png" width="110" alt="udp in node"/>

- [X] "Listen for udp messages"
- [X] Listen port
- [X] ipv4
- [X] Output String, Buffer, Base64 encoded string
- [X] "Listen for multicast messages"
- [ ] Local interface
- [ ] ipv6

See [UDP In documentation](https://flowfuse.com/docs/node-red/core-nodes/network/udp-in/) on FlowFuse.

Implemented using [`UDP` I/O class](https://419.ecma-international.org/#udp-socket) from ECMA-419.

> **Note**: Multicast is available on ESP32, ESP8266, Raspberry Pi Pico, Zephyr, and the macOS simulator. On other platforms, UDP In and UDP Out nodes that use multicast report an error when they start.

## UDP Out

<img class="node" src="../images/nodes/udp-out.png" width="130" alt="udp out node"/>

- [X] "Send udp message"
- [X] Send address and port in node or from message
- [X] ipv4
- [X] Bind to "local random port" and "local port" number
- [X] "Decode Base64 encoded payload'
- [X] "Send multicast message"
- [ ] "Send broadcast message"
- [ ] Local interface
- [ ] ipv6

See [UDP Out documentation](https://flowfuse.com/docs/node-red/core-nodes/network/udp-out/) on FlowFuse.

Implemented using [`UDP` I/O class](https://419.ecma-international.org/#udp-socket) from ECMA-419.

## TLS Configuration

- [X] CA certificate
- [X] Client certificate and private key
- [X] Verify server certificate
- [X] Server Name
- [X] ALPN Protocol
- [ ] Certificates from a PKCS #12 file
- [ ] Certificates from environment variables

See [TLS documentation](https://flowfuse.com/docs/node-red/core-nodes/network/tls/) on FlowFuse.

Used by the MQTT Broker, HTTP Request, and WebSocket Client nodes.

**Important**: There are no built-in certificates on the microcontroller. You must add any required certificates to your flow. See [TLS](../guide/network.md#tls) to learn how.

## OpenWeatherMap

<img class="node" src="../images/nodes/openweathermap.png" width="192" alt="openweathermap node"/>

Not a core node. The openweathermap node is in the [node-red-node-openweathermap](https://flows.nodered.org/node/node-red-node-openweathermap) package of the Node-RED library.

- [X] "Current weather for"
- [X] "5 day forecast for"
- [X] Location by Coordinates
- [X] Location by City / Country
- [X] Language
- [ ] "Combined current weather/forecast for" (requires TLS)

The API key is a credential, so exported as described in [Credentials](../guide/credentials.md).

**Note:** The [openweathermap node](https://flows.nodered.org/node/node-red-node-openweathermap) is the full Node-RED implementation with modifications to use `fetch` and to reduce its RAM footprint. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).
