# Network

The network nodes of Node-RED work on the MCU: MQTT, HTTP, WebSocket, TCP, and UDP. [Network nodes](../nodes/network.md) lists the features of each. This page covers what an MCU needs that a computer already has: a connection, the time, and certificates.

## Wi-Fi

The Wi-Fi network is set when building.

- With the MCU plugin, enter the SSID and password in the options of the build configuration
- From the command line, pass `ssid` and `password` to `mcconfig`

```
mcconfig -d -m -p esp32 ssid="my wi-fi" password="secret"
```

The MCU connects before the flows start, and reconnects if the connection is lost. Flows that don't use the network don't need Wi-Fi credentials.

To connect in other ways, for example with credentials entered by the user, see the Moddable SDK guides [Wi-Fi](https://moddable.com/guides/wifi/index) and [Captive Portal](https://moddable.com/guides/captive-portal/index).

## Time

An MCU does not know the time when it starts. After Wi-Fi connects, the time is set from the network using SNTP. The default server is `pool.ntp.org`. Set `sntp` to use another.

```
mcconfig -d -m -p esp32 ssid="my wi-fi" password="secret" sntp="time.example.com"
```

The time zone is taken from your computer when the MCU is connected to the debugger. It is saved on the MCU, so it is still correct when the MCU runs on its own.

For an MCU without a network, the [Clock node](../nodes/clock.md) keeps the time with a real-time clock.

## TLS

MQTT, HTTP Request, and WebSocket client nodes connect securely with a TLS configuration node, as in Node-RED. Select "Use TLS" in the node and create a TLS configuration.

A computer has hundreds of root certificates installed. An MCU does not have room. The certificate to verify each server must be added to the build.

**Public servers**. The Moddable SDK includes the well-known root certificates. If the certificate for a server is missing, the error names it, e.g. `Resource not found: ca109.der`. Add that certificate with a `moddable_manifest` [Comment node](../internals/manifests.md#flows-providing-manifests) in the flow.

```json
{"data": {"*": ["$(MODULES)/crypt/data/ca109.der"]}}
```

**Private servers**. Upload the CA certificate in the TLS configuration node, as in Node-RED. A client certificate and private key may also be provided.

| TLS configuration | |
| :--- | :--- |
| CA Certificate | Supported |
| Certificate and Private Key | Supported, for a client certificate |
| Verify server certificate | Supported. Turning it off skips verification, so no certificate is needed. Use only for testing |
| Server Name | Supported |
| ALPN Protocol | Supported |
| Certificates from PKCS #12 files and from environment variables | Not implemented |

The Moddable SDK guide [TLS](https://moddable.com/guides/tls/index) explains certificates on an MCU in more depth.

TLS is for outgoing connections. TLS for TCP nodes and for servers is not implemented.

## Servers

The HTTP In and WebSocket Listener nodes make the MCU a server.

The full Node-RED listens on port 1880. Node-RED MCU Edition listens on port 80. To use another port, set `config.noderedmcu.httpPort` with a `moddable_manifest` Comment node in the flow.

```json
{"config": {"noderedmcu": {"httpPort": 1880}}}
```

## Limits

An MCU can have only a few network connections open at a time. The number depends on the MCU and how it is configured. A flow with many MQTT brokers, HTTP requests, and servers running at once may need more than the default. The [tests](../internals/testing.md) show how to raise the limits on ESP32 and Zephyr.

UDP multicast is available on ESP32, ESP8266, Raspberry Pi Pico, Zephyr, and the macOS simulator.
