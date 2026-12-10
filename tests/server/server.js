/*
 * Copyright (c) 2026  Moddable Tech, Inc.
 *
 *   This file is part of the Moddable SDK Runtime.
 *
 *   The Moddable SDK Runtime is free software: you can redistribute it and/or modify
 *   it under the terms of the GNU Lesser General Public License as published by
 *   the Free Software Foundation, either version 3 of the License, or
 *   (at your option) any later version.
 *
 *   The Moddable SDK Runtime is distributed in the hope that it will be useful,
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *   GNU Lesser General Public License for more details.
 *
 *   You should have received a copy of the GNU Lesser General Public License
 *   along with the Moddable SDK Runtime.  If not, see <http://www.gnu.org/licenses/>.
 *
 */

/*
	Test server for the Node-RED MCU Edition network test flows.

	node server.js			run until stopped
	require("./server").start()	from run.js

	Ports (override with environment variables):
		HTTP_PORT			18080	HTTP
		HTTPS_PORT			18443	HTTPS, certificate for nrmcu-test.local
		HTTPS_EXPIRED_PORT	18444	HTTPS, expired certificate
		HTTPS_CLIENT_PORT	18445	HTTPS, client certificate required
		HTTPS_WRONGNAME_PORT	18446	HTTPS, certificate only for other.nrmcu-test.local
		MQTT_PORT			18883	MQTT
		MQTTS_PORT			18884	MQTT over TLS, certificate for nrmcu-test.local (ALPN "mqtt" or "nrmcu-test", if offered)
		MQTTS_CLIENT_PORT	18885	MQTT over TLS, client certificate required
		MQTTS_WRONGNAME_PORT	18886	MQTT over TLS, certificate only for other.nrmcu-test.local
		MQTT_AUTH_PORT		18887	MQTT, requires user "nrmcu", password "secret"
		TCP_PORT			18890	TCP: sends "hello\n" on connect, then echoes what it receives
		MULTICAST_PORT		18895	UDP multicast to group 239.255.78.77: each message is echoed, prefixed with "echo:", to the group on MULTICAST_PORT + 1

	A port that is already in use is skipped (and logged), so this can add services next to an older test server.

	HTTP routes (same on every port):
		/echo				the request as JSON: method, path, search (the query string as sent), query, headers, body, clientCN, alpn
		/text				"hello"
		/json				{"a":1}
		/notjson			"not json" (text/plain)
		/binary				bytes 0..255
		/status/<code>		that status, body "status <code>"
		/redirect/<code>	that redirect status to ?to= (default /echo)
		/chunked			"chunk1-chunk2-chunk3", sent chunked
		/large?size=N		N bytes, byte i is (i * 7) & 0xFF
		/slow?ms=N			"slow" after N ms
		/headers			"ok", with response header x-test-header: present
		/stats				connections and TLS handshakes per port since the last /stats/reset
		/stats/reset		clears the counts

	WebSocket (same on every HTTP port; ws: or wss:):
		/ws/describe		replies to each message with JSON: {binary, text (UTF-8, or null), base64, length}
		/ws/command			each message is a JSON command (or a whole Node-RED message with the command as its payload):
			{"op": "send", "text": t | "base64": data | "pattern": N}	the server sends that message (pattern: N bytes, byte i is (i * 7) & 0xFF)
			{"op": "info"}		replies with JSON: {service (port name), path, query, headers, protocols (requested), protocol (selected),
								clientCN, alpn, pings (received so far), connection (number of connections so far to this path and query)}
			{"op": "close", "code": 1000, "reason": ""}		the server closes the connection
			{"op": "terminate"}	the server drops the connection, without a close message
		With "greet" in the query, on connect the server sends {"op": "connected", "connection": N}.
		The server selects the first subprotocol requested.
		/mqtt				MQTT over WebSocket, to the MQTT broker below

	MQTT: one broker (aedes) behind all MQTT ports. At startup it holds one retained message, "nrmcu-test/retained" = "kept".
	Retained messages that clients publish under nrmcu-test/ are delivered but not stored, so runs do not affect each other.
	Inspection topics, published by the broker (QoS 0, not retained):
		nrmcu-meta/connect/<clientId>	when a client connects: its connect record (below), JSON
		nrmcu-meta/publish/<topic>		when a client publishes to <topic> under nrmcu-test/: its publish record, JSON
			{topic, qos, retain, payload (UTF-8 text, or null), base64, length, client: <connect record>}
		connect record: {clientId, keepalive, clean, username, password (true if sent), protocolVersion,
			port (service name: mqtt, mqtts, mqttsClient, mqttsWrongName, mqttAuth; over WebSocket, "ws:" and the HTTP service name, such as ws:http),
			cn (client certificate CN), alpn, accepted}
	Requests: a client publishes JSON to nrmcu-meta/request/<key>; replies go to nrmcu-meta/reply/<key> as JSON:
		{"op": "client", "clientId": id}		the client's latest connect record (including refused ones), or null
		{"op": "last", "topic": topic}			the latest publish record for that topic, or null
		{"op": "publish", "topic": topic, "payload": text | "base64": data | "pattern": N, "qos": 0, "retain": false}
												the broker publishes that (pattern: N bytes, byte i is (i * 7) & 0xFF); no reply
		{"op": "disconnect", "clientId": id}	the broker closes the client's connection (over WebSocket, with a close message); no reply
*/

const fs = require("fs");
const path = require("path");
const net = require("net");
const tls = require("tls");
const http = require("http");
const dgram = require("dgram");
const https = require("https");

const certs = path.join(__dirname, "certs");
const read = name => fs.readFileSync(path.join(certs, name));

const stats = {};
function count(name, key) {
	stats[name] ??= {connections: 0, handshakes: 0};
	stats[name][key] += 1;
}

function handler(name) {
	return (request, response) => {
		const url = new URL(request.url, "http://localhost");
		const chunks = [];
		request.on("data", chunk => chunks.push(chunk));
		request.on("end", () => route(name, url, request, Buffer.concat(chunks), response));
	};
}

function send(response, status, body, type = "text/plain", headers = {}) {
	if (!Buffer.isBuffer(body))
		body = Buffer.from(String(body));
	response.writeHead(status, {"content-type": type, "content-length": body.length, ...headers});
	response.end(body);
}

function route(name, url, request, body, response) {
	const parts = url.pathname.split("/").filter(Boolean);
	switch (parts[0]) {
		case "echo": {
			const peer = request.socket.getPeerCertificate?.();
			return send(response, 200, JSON.stringify({
				method: request.method,
				path: url.pathname,
				search: url.search,
				query: Object.fromEntries(url.searchParams),
				headers: request.headers,
				body: body.toString(),
				clientCN: peer?.subject?.CN,
				alpn: request.socket.alpnProtocol || undefined
			}), "application/json");
		}
		case "text":
			return send(response, 200, "hello");
		case "json":
			return send(response, 200, JSON.stringify({a: 1}), "application/json");
		case "notjson":
			return send(response, 200, "not json");
		case "binary":
			return send(response, 200, Buffer.from(Array.from({length: 256}, (v, i) => i)), "application/octet-stream");
		case "status": {
			const status = parseInt(parts[1]) || 500;
			return send(response, status, `status ${status}`);
		}
		case "redirect": {
			const status = parseInt(parts[1]) || 302;
			return send(response, status, "", "text/plain", {location: url.searchParams.get("to") || "/echo"});
		}
		case "chunked":
			response.writeHead(200, {"content-type": "text/plain"});		// no content-length: chunked
			response.write("chunk1-");
			setTimeout(() => {
				response.write("chunk2-");
				setTimeout(() => response.end("chunk3"), 10);
			}, 10);
			return;
		case "large": {
			const size = Math.min(parseInt(url.searchParams.get("size")) || 0, 1_000_000);
			return send(response, 200, Buffer.from(Array.from({length: size}, (v, i) => (i * 7) & 0xFF)), "application/octet-stream");
		}
		case "slow":
			return setTimeout(() => send(response, 200, "slow"), parseInt(url.searchParams.get("ms")) || 0);
		case "headers":
			return send(response, 200, "ok", "text/plain", {"x-test-header": "present"});
		case "ws":		// WebSocket endpoints, without the upgrade
			return send(response, 426, "upgrade required", "text/plain", {upgrade: "websocket"});
		case "stats":
			if ("reset" === parts[1]) {
				for (const key in stats)
					delete stats[key];
				return send(response, 200, "reset");
			}
			return send(response, 200, JSON.stringify(stats), "application/json");
		default:
			return send(response, 404, "not found");
	}
}

// ---------------------------------------------------------------- MQTT

const MQTT_TEST = "nrmcu-test/";
const MQTT_AUTH = {username: "nrmcu", password: "secret"};

function utf8(buffer) {
	try {
		return new TextDecoder("utf-8", {fatal: true}).decode(buffer);
	}
	catch {
		return null;
	}
}

async function createMQTTBroker(ports) {
	const {Aedes} = await import("aedes");		// ES module
	const portNames = new Map(Object.entries(ports).map(([name, port]) => [port, name]));
	const records = new WeakMap;		// client -> connect record
	const clients = new Map;			// clientId -> latest connect record
	const published = new Map;			// topic -> latest publish record

	const meta = (topic, value) => setImmediate(() => broker.publish({cmd: "publish", topic, payload: Buffer.from(JSON.stringify(value)), qos: 0, retain: false, dup: false}, () => {}));

	function request(key, payload) {
		let value;
		try {
			value = JSON.parse(payload.toString());
		}
		catch {
			return meta(`nrmcu-meta/reply/${key}`, {error: "request is not JSON"});
		}
		switch (value?.op) {
			case "client":
				return meta(`nrmcu-meta/reply/${key}`, clients.get(value.clientId) ?? null);
			case "last":
				return meta(`nrmcu-meta/reply/${key}`, published.get(value.topic) ?? null);
			case "disconnect": {		// the broker closes the client's connection, as it does to end a session (MQTT 3.1.1 has no DISCONNECT from the server)
				const client = broker.clients[value.clientId];
				return setImmediate(() => client?.close());
			}
			case "publish": {
				let data;
				if (undefined !== value.pattern)
					data = Buffer.from(Array.from({length: Math.min(Number(value.pattern), 1_000_000)}, (v, i) => (i * 7) & 0xFF));
				else if (undefined !== value.base64)
					data = Buffer.from(value.base64, "base64");
				else
					data = Buffer.from(String(value.payload ?? ""));
				return setImmediate(() => broker.publish({cmd: "publish", topic: String(value.topic), payload: data, qos: Number(value.qos ?? 0), retain: !!value.retain, dup: false}, () => {}));
			}
			default:
				return meta(`nrmcu-meta/reply/${key}`, {error: "unknown op"});
		}
	}

	const broker = await Aedes.createBroker({
		heartbeatInterval: 3_600_000,
		preConnect(client, packet, callback) {
			const conn = client.conn;
			const record = {
				clientId: packet.clientId,
				keepalive: packet.keepalive,
				clean: packet.clean,
				username: packet.username ?? null,
				password: undefined !== packet.password,
				protocolVersion: packet.protocolVersion,
				port: conn.nrmcuService ?? portNames.get(conn.localPort) ?? null,		// nrmcuService: MQTT over WebSocket
				cn: conn.getPeerCertificate?.()?.subject?.CN ?? null,
				alpn: conn.alpnProtocol || null,
				accepted: false
			};
			records.set(client, record);
			clients.set(packet.clientId, record);
			callback(null, true);
		},
		authenticate(client, username, password, callback) {
			const record = records.get(client);
			const accepted = ("mqttAuth" !== record?.port) || ((MQTT_AUTH.username === username) && (MQTT_AUTH.password === password?.toString()));
			if (record)
				record.accepted = accepted;
			callback(null, accepted);
		},
		authorizePublish(client, packet, callback) {
			const topic = packet.topic;
			if (client && topic.startsWith(MQTT_TEST)) {
				const record = {
					topic,
					qos: packet.qos,
					retain: !!packet.retain,
					payload: utf8(packet.payload),
					base64: Buffer.from(packet.payload).toString("base64"),
					length: packet.payload.length,
					client: records.get(client) ?? null
				};
				published.set(topic, record);
				meta("nrmcu-meta/publish/" + topic, record);
				packet.retain = false;		// deliver, but do not store: the flows use the same topics on every run
			}
			else if (client && topic.startsWith("nrmcu-meta/request/"))
				request(topic.slice(19), packet.payload);
			callback(null);
		}
	});
	broker.on("clientReady", client => {
		const record = records.get(client);
		if (record)
			meta("nrmcu-meta/connect/" + client.id, record);
	});
	broker.on("clientError", () => {});
	broker.on("connectionError", () => {});

	broker.publish({cmd: "publish", topic: MQTT_TEST + "retained", payload: Buffer.from("kept"), qos: 0, retain: true, dup: false}, () => {});

	const handle = conn => broker.handle(conn);
	const tlsOptions = {key: read("server.key"), cert: read("server.pem"),
		ALPNCallback: ({protocols}) => ["nrmcu-test", "mqtt"].find(protocol => protocols.includes(protocol))};		// none offered or matched: no ALPN
	return {
		broker,
		servers: {
			mqtt: net.createServer(handle),
			mqtts: tls.createServer(tlsOptions, handle),
			mqttsClient: tls.createServer({...tlsOptions, ca: read("ca.pem"), requestCert: true, rejectUnauthorized: true}, handle),
			mqttsWrongName: tls.createServer({...tlsOptions, cert: read("wrongname.pem")}, handle),
			mqttAuth: net.createServer(handle),
		}
	};
}

// ---------------------------------------------------------------- WebSocket

function createWebSocketServer() {
	const {WebSocketServer} = require("ws");
	const {Duplex} = require("stream");
	const connections = new Map;		// path and query -> connections so far
	const wss = new WebSocketServer({
		noServer: true,
		handleProtocols: protocols => protocols.values().next().value ?? false		// the first requested
	});

	function describe(data, isBinary) {
		return JSON.stringify({binary: isBinary, text: utf8(data), base64: data.toString("base64"), length: data.length});
	}

	function command(name, url, request, ws, info, data, isBinary) {
		let value;
		try {
			value = JSON.parse(data.toString());
			if (undefined === value?.op)
				value = value?.payload;		// sent with "Send/Receive entire message"
		}
		catch {
		}
		switch (value?.op) {
			case "send":
				if (undefined !== value.pattern)
					return ws.send(Buffer.from(Array.from({length: Math.min(Number(value.pattern), 1_000_000)}, (v, i) => (i * 7) & 0xFF)));
				if (undefined !== value.base64)
					return ws.send(Buffer.from(value.base64, "base64"));
				return ws.send(String(value.text ?? ""));
			case "info":
				return ws.send(JSON.stringify(info));
			case "close":
				return ws.close(value.code ?? 1000, value.reason ?? "");
			case "terminate":
				return ws.terminate();
			default:
				return ws.send(JSON.stringify({error: "not a command", received: JSON.parse(describe(data, isBinary))}));
		}
	}

	function connection(name, url, request, ws) {
		const key = url.pathname + url.search;
		const n = (connections.get(key) ?? 0) + 1;
		connections.set(key, n);
		const peer = request.socket.getPeerCertificate?.();
		const info = {
			service: name,
			path: url.pathname,
			query: Object.fromEntries(url.searchParams),
			headers: request.headers,
			protocols: (request.headers["sec-websocket-protocol"] ?? "").split(",").map(protocol => protocol.trim()).filter(Boolean),
			protocol: ws.protocol || null,
			clientCN: peer?.subject?.CN ?? null,
			alpn: request.socket.alpnProtocol || null,
			pings: 0,
			connection: n
		};
		ws.on("ping", () => info.pings++);
		ws.on("error", () => {});
		ws.on("message", (data, isBinary) => {
			if ("/ws/describe" === url.pathname)
				ws.send(describe(data, isBinary));
			else
				command(name, url, request, ws, info, data, isBinary);
		});
		if (url.searchParams.has("greet"))
			ws.send(JSON.stringify({op: "connected", connection: n}));
	}

	const result = {
		wss,
		mqtt: undefined,		// the MQTT broker, for /mqtt
		upgrade(name) {
			return (request, socket, head) => {
				const url = new URL(request.url, "http://localhost");
				if (("/mqtt" === url.pathname) && result.mqtt) {
					return wss.handleUpgrade(request, socket, head, ws => {		// aedes 1.x loses data pushed twice in one tick, so messages that arrive together are pushed together
						let pending;
						const stream = new Duplex({
							read() {},
							write(chunk, encoding, callback) {
								ws.send(chunk, callback);
							},
							final(callback) {
								ws.close();
								callback();
							},
							destroy(error, callback) {		// the broker closed the connection: send a close message, as a WebSocket server does
								ws.close(1000);
								callback(error);
							}
						});
						ws.on("message", data => {
							if (pending)
								return void pending.push(data);
							pending = [data];
							setImmediate(() => {
								stream.push(Buffer.concat(pending));
								pending = undefined;
							});
						});
						ws.on("close", () => setImmediate(() => stream.push(null)));		// after pending data
						ws.on("error", () => {});
						stream.on("error", () => {});
						stream.nrmcuService = "ws:" + name;
						result.mqtt.handle(stream);
					});
				}
				if (!["/ws/describe", "/ws/command"].includes(url.pathname))
					return socket.destroy();
				wss.handleUpgrade(request, socket, head, ws => connection(name, url, request, ws));
			};
		}
	};
	return result;
}

// ---------------------------------------------------------------- UDP multicast

const MULTICAST_GROUP = "239.255.78.77";

function createMulticastResponder(port) {		// resolves to the socket, or to undefined (logged) if it cannot listen or join the group
	return new Promise(resolve => {
		const socket = dgram.createSocket({type: "udp4", reuseAddr: true});
		socket.once("error", error => {
			console.log(`test server: UDP multicast on port ${port} unavailable: ${error.message}`);
			socket.close();
			resolve();
		});
		socket.bind(port, () => {
			try {
				socket.addMembership(MULTICAST_GROUP);
				socket.setMulticastTTL(128);
			}
			catch (error) {
				console.log(`test server: UDP multicast group ${MULTICAST_GROUP} unavailable: ${error.message}`);
				socket.close();
				return resolve();
			}
			socket.removeAllListeners("error");
			socket.on("error", () => {});		// for example, a send fails without local network access
			const local = new Set(Object.values(require("os").networkInterfaces()).flat().map(address => address.address));
			socket.on("message", (data, from) => {
				if (local.has(from.address))
					return;		// from this computer: a Wi-Fi access point may reflect its own messages back to it (and a sender on this computer turns off loopback, so it needs a responder elsewhere)
				socket.send(Buffer.concat([Buffer.from("echo:"), data]), port + 1, MULTICAST_GROUP);
			});
			resolve(socket);
		});
	});
}

// ---------------------------------------------------------------- start

async function start(options = {}) {
	const env = process.env;
	const ports = {
		http: Number(env.HTTP_PORT || 18080),
		https: Number(env.HTTPS_PORT || 18443),
		httpsExpired: Number(env.HTTPS_EXPIRED_PORT || 18444),
		httpsClient: Number(env.HTTPS_CLIENT_PORT || 18445),
		httpsWrongName: Number(env.HTTPS_WRONGNAME_PORT || 18446),
		mqtt: Number(env.MQTT_PORT || 18883),
		mqtts: Number(env.MQTTS_PORT || 18884),
		mqttsClient: Number(env.MQTTS_CLIENT_PORT || 18885),
		mqttsWrongName: Number(env.MQTTS_WRONGNAME_PORT || 18886),
		mqttAuth: Number(env.MQTT_AUTH_PORT || 18887),
		tcp: Number(env.TCP_PORT || 18890),
		multicast: Number(env.MULTICAST_PORT || 18895),
	};
	const tlsOptions = {key: read("server.key"), cert: read("server.pem"), ALPNProtocols: ["http/1.1", "nrmcu-test"]};
	const servers = {
		http: http.createServer(handler("http")),
		https: https.createServer(tlsOptions, handler("https")),
		httpsExpired: https.createServer({...tlsOptions, cert: read("expired.pem")}, handler("httpsExpired")),
		httpsClient: https.createServer({...tlsOptions, ca: read("ca.pem"), requestCert: true, rejectUnauthorized: true}, handler("httpsClient")),
		httpsWrongName: https.createServer({...tlsOptions, cert: read("wrongname.pem")}, handler("httpsWrongName")),
	};
	for (const [name, server] of Object.entries(servers)) {
		server.keepAliveTimeout = 30_000;
		server.on("connection", () => count(name, "connections"));
		server.on("secureConnection", () => count(name, "handshakes"));
	}
	const ws = createWebSocketServer();
	for (const [name, server] of Object.entries(servers))
		server.on("upgrade", ws.upgrade(name));
	const mqtt = await createMQTTBroker(ports);
	ws.mqtt = mqtt.broker;
	Object.assign(servers, mqtt.servers);
	servers.tcp = net.createServer(socket => {		// greet, then echo
		socket.on("error", () => {});
		socket.write("hello\n");
		socket.pipe(socket);
	});

	const sockets = new Set;
	for (const server of Object.values(servers)) {
		server.on("connection", socket => {
			sockets.add(socket);
			socket.on("close", () => sockets.delete(socket));
		});
	}

	const listening = {}, skipped = {};
	const results = await Promise.allSettled(Object.entries(servers).map(([name, server]) => new Promise((resolve, reject) => {
		server.on("tlsClientError", () => {});		// rejected handshakes are expected by some tests
		server.once("error", reject);
		server.listen(ports[name], options.host, () => {
			server.removeListener("error", reject);
			resolve();
		});
	})));
	const names = Object.keys(servers);
	let error;
	results.forEach((result, i) => {
		const name = names[i];
		if ("fulfilled" === result.status)
			listening[name] = ports[name];
		else if ("EADDRINUSE" === result.reason?.code) {
			skipped[name] = ports[name];
			delete servers[name];
		}
		else
			error ??= result.reason;
	});
	const multicast = await createMulticastResponder(ports.multicast);
	if (multicast)
		listening.multicast = ports.multicast;
	const close = async () => {
		multicast?.close();
		await new Promise(resolve => mqtt.broker.close(resolve));
		ws.wss.close();
		for (const socket of sockets)
			socket.destroy();
		await Promise.all(Object.values(servers).map(server => new Promise(resolve => {
			server.closeAllConnections?.();
			server.close(() => resolve());
		})));
	};
	if (error) {
		await close();
		throw error;
	}
	if (Object.keys(skipped).length)
		console.log("test server: ports already in use, skipped:", JSON.stringify(skipped));
	return {ports, listening, skipped, close};
}

module.exports = {start};

if (require.main === module) {
	start().then(({listening}) => console.log("test server listening", JSON.stringify(listening)));
}
