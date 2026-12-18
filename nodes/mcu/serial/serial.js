/*
 * Copyright JS Foundation and other contributors, http://js.foundation
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 **/

/*
	based on node-red-node-serialport 2.1.1 (25-serial.js)
	modified for Node-RED MCU Edition:
		- nodes are subclasses of Node; the node types are mcu_serial_port, mcu_serial_in, mcu_serial_out, mcu_serial_request, and mcu_serial_control
		- the serial port is a transport (UART, BLE peripheral, or BLE central) created by a function nodered2mcu generates from the configuration
		- the transport replaces the serialport package: onReady, onData, onDisconnect, and onError callbacks replace its events
		- the serial pool is keyed by the configuration node's id, rather than the port path
		- 8 data bits, no parity, 1 stop bit; no DTR, RTS, CTS, or DSR
		- binary data is a Uint8Array (Buffer), strings are decoded as UTF-8
		- smaller input buffer (bufMaxSize)
		- input is copied in runs of bytes, rather than one byte at a time
		- an error opening the port is the status of the nodes that use the port
		- serial out and serial control add their listeners once for each time the port opens, as serial in and serial request do
		- msg.baudrate changes the configured baud rate: serial control reports it, and the port reopens with it
		- no close handlers: nodes are not closed
*/

import {Node, configFlowID} from "nodered";
import TextDecoder from "text/decoder";

const bufMaxSize = 1024;  // Max serial buffer size, for inputs... (32768 in Node-RED)
const serialReconnectTime = 15000;

let decoder;
function decode(bytes) {		// UTF-8, as Buffer toString. Created on first use: not at preload
	decoder ??= new TextDecoder;
	return decoder.decode(bytes);
}

function log(message) {		// as RED.log
	trace(message, "\n");
}

function unescape(value) {
	return value.replace("\\n","\n").replace("\\r","\r").replace("\\t","\t").replace("\\e","\e").replace("\\f","\f").replace("\\0","\0"); // jshint ignore:line
}

const noResponse = Object.freeze({response: false});
function writeOptions(msg) {		// msg.response false: a Bluetooth LE central writes without response. Other transports ignore it.
	return (false === msg.response) ? noResponse : undefined;
}

function toBytes(value) {
	if (value instanceof Uint8Array)
		return value;
	if (ArrayBuffer.isView(value))
		return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
	if (value instanceof ArrayBuffer)
		return new Uint8Array(value);
	return new Uint8Array(ArrayBuffer.fromString(value));
}

class Emitter {		// the subset of EventEmitter used here
	#events = {};
	on(event, handler) {
		(this.#events[event] ??= []).push(handler);
	}
	emit(event, ...args) {
		const handlers = this.#events[event];
		if (!handlers)
			return false;
		for (let i = 0; i < handlers.length; i++)
			handlers[i](...args);
		return true;
	}
}

// Configuration Node
class SerialPortNode extends Node {
	#transport;

	onStart(n) {
		super.onStart(n);
		this.serialport = n.serialport;
		this.newline = n.newline; /* overloaded: split character, timeout, or character count */
		this.addchar = n.addchar || "";
		this.serialbaud = parseInt(n.serialbaud) || 57600;
		this.databits = 8;
		this.parity = "none";
		this.stopbits = 1;
		this.dtr = "none";
		this.rts = "none";
		this.cts = "none";
		this.dsr = "none";
		this.bin = n.bin || "false";
		this.out = n.out || "char";
		this.enabled = n.enabled || true;
		this.waitfor = n.waitfor || "";
		this.responsetimeout = n.responsetimeout || 10000;
		this.#transport = n.transport;
		this.events = new Emitter;
	}
	transport(options) {
		return this.#transport(options);
	}
	on(event, handler) {
		this.events.on(event, handler);
	}
	emit(event, ...args) {
		this.events.emit(event, ...args);
	}
	changePort(serialPort) {
		serialPool.close(this.id,() => {});
		this.serialbaud = parseInt(serialPort.serialbaud) || this.serialbaud;
		this.bin = serialPort.bin || this.bin;
		this.out = serialPort.out || this.out;
	}

	static type = "mcu_serial_port";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

function getConfig(node, n) {
	const serialConfig = flows.get(configFlowID).getNode(n.serial);
	if (!serialConfig)
		node.error("missing serial config", {});
	return serialConfig;
}

// Node-RED MCU Edition: an error opening the port (invalid pin, port in use) is shown as the status of each node that uses the port.
// The port may have already failed to open when a node gets it.
function showPortError(node) {
	const show = (error) => node.status({fill:"red",shape:"ring",text:error});
	node.port.on('error', show);
	if (node.port.error) { show(node.port.error); }
}

// receives msgs and sends them to the serial port
class SerialOutNode extends Node {
	onStart(n) {
		super.onStart(n);
		this.serialConfig = getConfig(this, n);
		if (!this.serialConfig)
			return;

		var node = this;
		var serialConfig = this.serialConfig;

		this.serialConfig.on('start', function() {
			setCallback(node);
		});

		function setCallback(node) {
			var port = serialPool.get(serialConfig);
			if (node.port === port) { return; }
			node.port = port;
			node.port.on('ready', function() {
				node.status({fill:"green",shape:"dot",text:"node-red:common.status.connected"});
			});
			node.port.on('closed', function() {
				node.status({fill:"red",shape:"ring",text:"node-red:common.status.not-connected"});
			});
			node.port.on('stopped', function() {
				node.status({fill:"grey",shape:"ring",text:"stopped"});
			});
			showPortError(node);
		}
		setCallback(node);
	}
	onMessage(msg, done) {
		const node = this;
		if (!node.port)
			return void done();
		if (msg.hasOwnProperty("baudrate")) {
			var baud = parseInt(msg.baudrate);
			if (isNaN(baud)) {
				node.error("Baudrate is invalid",msg);
			} else {
				node.port.update({baudRate: baud},function(err,res) {
					if (err) {
						node.error("serial port " + node.port.path + " " + err,msg);
					}
				});
			}
		}
		if (!msg.hasOwnProperty("payload")) { return void done(); } // do nothing unless we have a payload
		var payload = node.port.encodePayload(msg.payload);
		node.port.write(payload,function(err,res) {
			if (err) {
				node.error("serial port " + node.port.path + " " + err,msg);
			}
		}, writeOptions(msg));
		done();
	}

	static type = "mcu_serial_out";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

// receives data from the serial port and emits msgs
class SerialInNode extends Node {
	onStart(n) {
		super.onStart(n);
		this.serialConfig = getConfig(this, n);
		if (!this.serialConfig)
			return;

		var node = this;

		this.serialConfig.on('start', function() {
			setCallback(node, node.serialConfig);
		});

		function setCallback(node) {
			var port = serialPool.get(node.serialConfig);
			if (node.port === port) { return; }
			node.status({fill:"grey",shape:"dot",text:"node-red:common.status.not-connected"});
			node.port = port;

			node.port.on('data', function(msgout) {
				node.send(msgout);
			});
			node.port.on('ready', function() {
				node.status({fill:"green",shape:"dot",text:"node-red:common.status.connected"});
			});
			node.port.on('closed', function() {
				node.status({fill:"red",shape:"ring",text:"node-red:common.status.not-connected"});
			});
			node.port.on('stopped', function() {
				node.status({fill:"grey",shape:"ring",text:"stopped"});
			});
			showPortError(node);
		}
		setCallback(node)
	}

	static type = "mcu_serial_in";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

// request data and waits for reply
class SerialRequestNode extends Node {
	onStart(n) {
		super.onStart(n);
		this.serialConfig = getConfig(this, n);
		if (!this.serialConfig)
			return;

		var node = this;

		let serialConfig = this.serialConfig;
		serialConfig.on('start', function() {
			setCallback(node);
		});

		// Serial In
		function setCallback(node) {
			var port = serialPool.get(node.serialConfig);
			if (node.port === port) { return; }
			node.port = port;
			node.port.on('data', function (msgout, sender) {
				// serial request will only process incoming data pertaining to its own request (i.e. when it's at the head of the queue)
				if (sender !== node) { return; }
				node.status({ fill: "green", shape: "dot", text: "node-red:common.status.ok" });
				msgout.status = "OK";
				node.send(msgout);
			});
			node.port.on('timeout', function (msgout, sender) {
				if (sender !== node) { return; }
				msgout.status = "ERR_TIMEOUT";
				node.status({ fill: "red", shape: "ring", text: "timeout" });
				node.send(msgout);
			});
			node.port.on('ready', function () {
				node.status({ fill: "green", shape: "dot", text: "node-red:common.status.connected" });
			});
			node.port.on('closed', function () {
				node.status({ fill: "red", shape: "ring", text: "node-red:common.status.not-connected" });
			});
			node.port.on('stopped', function() {
				node.status({fill:"grey",shape:"ring",text:"stopped"});
			});
			showPortError(node);
		}
		setCallback(node);
	}
	onMessage(msg, done) {
		const node = this;
		if (!node.port)
			return void done();
		if (msg.hasOwnProperty("baudrate")) {
			var baud = parseInt(msg.baudrate);
			if (isNaN(baud)) {
				node.error("Baudrate is invalid",msg);
			} else {
				node.port.update({baudRate: baud},function(err,res) {
					if (err) {
						node.error("serial port " + node.port.path + " " + err,msg);
					}
				});
			}
		}
		if (!msg.hasOwnProperty("payload")) { return void done(); } // do nothing unless we have a payload
		if (msg.hasOwnProperty("count") && (typeof msg.count === "number") && (node.serialConfig.out === "count")) {
			node.serialConfig.newline = msg.count;
		}
		if (msg.hasOwnProperty("flush") && msg.flush === true) { node.port.serial?.flush(); }
		node.status({fill:"yellow",shape:"dot",text:"waiting"});
		node.port.enqueue(msg,node,function(err,res) {
			if (err) {
				node.error("serial port " + node.port.path + " " + err,msg);
			}
		});
		done();
	}

	static type = "mcu_serial_request";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

// control node to stop, start, reconfigure ports
class SerialControlNode extends Node {
	onStart(n) {
		super.onStart(n);
		this.serialConfig = getConfig(this, n);
		if (!this.serialConfig)
			return;

		var node = this;
		setCallback(node);
		this.serialConfig.on('start', function() {
			setCallback(node);
		});

		function setCallback(node) {
			var port = serialPool.get(node.serialConfig);
			if (node.port === port) { return; }
			node.port = port;
			node.port.on('stopped', function() {
				node.status({fill:"grey",shape:"ring",text:"stopped"});
			});
			node.port.on('ready', function() {
				node.status({fill:"green",shape:"dot",text:node.serialConfig.serialbaud+","+node.serialConfig.databits+","+(node.serialConfig.parity.toUpperCase().substr(0,1))+","+node.serialConfig.stopbits});
			});
			showPortError(node);
		}
	}
	onMessage(msg, done) {
		const configProps = [
			"serialport", "serialbaud", "databits", "parity", "stopbits",
			"dtr", "rts", "cts", "dsr"
		];
		const node = this;
		if (!node.port)
			return void done();
		if (msg.hasOwnProperty("flush") && msg.flush === true) { node.port.serial?.flush(); }
		if (configProps.some((p) => { return msg.payload?.hasOwnProperty(p) })) {
			msg.payload.enabled = msg.payload.hasOwnProperty('enabled') ? msg.payload.enabled : true;
			node.serialConfig.changePort(msg.payload);
		}
		var stat = {fill:"green",shape:"dot",text:node.serialConfig.serialbaud+","+node.serialConfig.databits+","+(node.serialConfig.parity.toUpperCase().substr(0,1))+","+node.serialConfig.stopbits}
		if (msg.payload?.hasOwnProperty("enabled")) {
			node.serialConfig.enabled = msg.payload.enabled;
			if (msg.payload.enabled === true || msg.payload.enabled === "true") {
				node.serialConfig.emit('start');
			}
			else {
				serialPool.close(node.serialConfig.id,() => {
					log("[serialconfig:"+node.serialConfig.id+"] " + node.serialConfig.serialport + " stopped");
				});
				stat.fill = "grey";
				stat.shape = "ring";
			}
		}
		let currentConfig = {};
		configProps.map((p) => {
			currentConfig[p] = node.serialConfig[p];
		});
		currentConfig.enabled = node.serialConfig.enabled;
		if (node.port.error) { stat = {fill:"red",shape:"ring",text:node.port.error}; }		// the port did not open
		node.status(stat);
		node.send({payload:currentConfig});
		done();
	}

	static type = "mcu_serial_control";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

var serialPool = (function() {
	var connections = {};
	return {
		get:function(serialConfig) {
			// make local copy of configuration -- perhaps not needed?
			var port = serialConfig.serialport,
				baud = serialConfig.serialbaud,
				newline = ""+serialConfig.newline,
				spliton = serialConfig.out,
				waitfor = serialConfig.waitfor,
				binoutput = serialConfig.bin,
				addchar = serialConfig.addchar,
				responsetimeout = serialConfig.responsetimeout;
			var id = serialConfig.id;
			// just return the connection object if already have one
			// key is the configuration node
			if (connections[id]) { return connections[id]; }

			// State variables to be used by the on('data') handler
			var i = 0; // position in the buffer
			// .newline is misleading as its meaning depends on the split input policy:
			//   "char"  : a msg will be sent after a character with value .newline is received
			//   "time"  : a msg will be sent after .newline milliseconds
			//   "count" : a msg will be sent after .newline characters
			// if we use "count", we already know how big the buffer will be
			var bufSize = (spliton === "count") ? Number(newline): bufMaxSize;

			waitfor = unescape(waitfor);
			if (waitfor.substr(0,2) == "0x") { waitfor = parseInt(waitfor,16); }
			if (waitfor.length === 1) { waitfor = waitfor.charCodeAt(0); }
			var active = (waitfor === "") ? true : false;
			var buf = new Uint8Array(bufSize);

			var splitc; // split character
			// Parse the split character onto a 1-char buffer we can immediately compare against
			if (newline.substr(0,2) == "0x") {
				splitc = Uint8Array.of(parseInt(newline));
			}
			else {
				splitc = toBytes(unescape(newline));
			}
			if (addchar === true) { addchar = splitc; }
			else {
				addchar = unescape(addchar);
				if (addchar.substr(0,2) == "0x") { addchar = Uint8Array.of(parseInt(addchar)); }
			}
			connections[id] = (function() {
				var obj = {
					_emitter: new Emitter(),
					serial: null,
					path: port,
					error: null,		// why the port did not open
					_closing: false,
					tout: null,
					queue: [],
					on: function(a,b) { this._emitter.on(a,b); },
					close: function(cb) { this.serial.close(cb); },
					encodePayload: function (payload) {
						if (!((payload instanceof ArrayBuffer) || ArrayBuffer.isView(payload))) {
							if (typeof payload === "object") {
								payload = JSON.stringify(payload);
							}
							else {
								payload = payload.toString();
							}
						}
						payload = toBytes(payload);
						if (addchar !== "") {
							addchar = toBytes(addchar);
							const result = new Uint8Array(payload.length + addchar.length);
							result.set(payload);
							result.set(addchar, payload.length);
							payload = result;
						}
						return payload;
					},
					write: function(m,cb,options) {
						if (this._closing || !this.serial) { return; }		// as in Node-RED: a write to a port that is not open waits for it to open, which it does not
						this.serial.write(m,cb,options);
					},
					update: function(m,cb) {
						if (this._closing || !this.serial) { return void cb?.("Port is not open"); }
						this.serial.update(m,cb);
						if (m.baudRate) { baud = serialConfig.serialbaud = m.baudRate; }		// Node-RED MCU Edition: msg.baudrate changes the configuration too
					},
					enqueue: function(msg,sender,cb) {
						var payload = this.encodePayload(msg.payload);
						var qobj = {
							sender: sender,
							msg: msg,
							payload: payload,
							cb: cb,
							options: writeOptions(msg),
						}
						this.queue.push(qobj);
						// If we're enqueing the first message in line,
						// we shall send it right away
						if (this.queue.length === 1) {
							this.writehead();
						}
					},
					writehead: function() {
						if (!this.queue.length) { return; }
						var qobj = this.queue[0];
						this.write(qobj.payload,qobj.cb,qobj.options);
						var msg = qobj.msg;
						var timeout = msg.timeout || responsetimeout;
						this.tout = setTimeout(function () {
							obj.tout = null;
							var msgout = obj.dequeue() || {};
							msgout.port = port;
							// if we have some leftover stuff, just send it
							if (i !== 0) {
								var m = buf.slice(0,i);
								i = 0;
								if (binoutput !== "bin") { m = decode(m); }
								msgout.payload = m;
							}
							/* Notify the sender that a timeout occurred */
							obj._emitter.emit('timeout',msgout,qobj.sender);
						}, Number(timeout));
					},
					dequeue: function() {
						// if we are trying to dequeue stuff from an
						// empty queue, that's an unsolicited message
						if (!this.queue.length) { return null; }
						var msg = Object.assign({}, this.queue[0].msg);
						msg = Object.assign(msg, {
							request_payload: msg.payload,
							request_msgid: msg._msgid,
						});
						delete msg.payload;
						if (this.tout) {
							clearTimeout(obj.tout);
							obj.tout = null;
						}
						this.queue.shift();
						this.writehead();
						return msg;
					},
				}
				var olderr = "";
				// Node-RED MCU Edition: onData copies runs of bytes, rather than one byte at a time. A run ends at the split character,
				// the end of a message, or the end of the data. One message per byte, and a count (msg.count on a request changes it)
				// that is not from 1 to the buffer's size, use the original loop.
				var copyRuns = (newline !== "") && ((spliton === "time") || (spliton === "interbyte") || (spliton === "char") || (spliton === "count"));
				var onData = function(d) {
					function emitData(data) {		// data is a view of buf
						if (active === true) {
							var m = (binoutput !== "bin") ? decode(data) : new Buffer(data);		// copy
							var last_sender = null;
							if (obj.queue.length) { last_sender = obj.queue[0].sender; }
							var msgout = obj.dequeue() || {};
							msgout.payload = m;
							msgout.port = port;
							obj._emitter.emit('data', msgout, last_sender);
						}
						active = (waitfor === "") ? true : false;
					}
					function startTimer() {
						// if we had a response timeout set, clear it:
						// we'll emit at least 1 character at some point anyway
						if (obj.tout) {
							clearTimeout(obj.tout);
							obj.tout = null;
						}
						obj.tout = setTimeout(function () {
							obj.tout = null;
							emitData(buf.subarray(0, i));
							i=0;
						}, Number(newline));
					}

					var runs = copyRuns, end = bufSize;		// a message ends after end bytes
					if (runs && (spliton === "count")) {
						end = parseInt(serialConfig.newline);
						runs = (end >= 1) && (end <= bufSize) && (i < bufSize) && (newline !== 0) && (serialConfig.newline !== 0) && (serialConfig.newline !== "");
					}
					if (runs) {
						for (var z = 0, length = d.length; z < length; ) {
							if (!active) {		// drop what is before the start character
								z = d.indexOf(waitfor, z);		// waitfor is a number, or a string that matches no byte
								if (z < 0) { return; }
								active = true;
							}
							var n = Math.min(length - z, Math.max(end - i, 1));		// a smaller msg.count ends the message at the next byte
							if (spliton === "char") {
								var at = d.indexOf(splitc[0], z);
								if ((at >= 0) && (at < (z + n))) { n = at - z + 1; }
							}
							buf.set((n === length) ? d : d.subarray(z, z + n), i);
							var first = (i === 0);
							i += n;
							z += n;
							if (spliton === "count") { newline = serialConfig.newline; }
							if ((i >= end) || ((spliton === "char") && (buf[i - 1] === splitc[0]))) {
								if ((spliton === "time" || spliton === "interbyte") && obj.tout) {
									clearTimeout(obj.tout);
									obj.tout = null;
								}
								emitData(buf.subarray(0, i));
								i = 0;
							}
							else if ((spliton === "time" && first) || (spliton === "interbyte" && z === length)) {
								startTimer();		// time: at the first byte; interbyte: at the last byte of the data
							}
						}
						return;
					}

					for (var z=0; z<d.length; z++) {
						var c = d[z];
						if (c === waitfor) { active = true; }
						if (!active) { continue; }
						// handle the trivial case first -- single char buffer
						if ((newline === 0)||(newline === "")) {
							emitData(Uint8Array.of(c));
							continue;
						}

						// save incoming data into local buffer
						buf[i] = c;
						i += 1;

						// do the timer thing
						if (spliton === "time" || spliton === "interbyte") {
							if (i === bufMaxSize) {		// full: emit it now, as "char" does (bufMaxSize is 32768 in Node-RED, so it rarely fills there)
								if (obj.tout) {
									clearTimeout(obj.tout);
									obj.tout = null;
								}
								emitData(buf.subarray(0, i));
								i = 0;
								continue;
							}
							// start the timeout at the first character in case of regular timeout
							// restart it at the last character of the this event in case of interbyte timeout
							if ((spliton === "time" && i === 1) ||
								(spliton === "interbyte" && z === d.length-1)) {
								startTimer();
							}
						}
						// count bytes into a buffer...
						else if (spliton === "count") {
							newline = serialConfig.newline;
							if ( i >= parseInt(newline)) {
								emitData(buf.subarray(0,i));
								i=0;
							}
						}
						// look to match char...
						else if (spliton === "char") {
							if ((c === splitc[0]) || (i === bufMaxSize)) {
								emitData(buf.subarray(0,i));
								i=0;
							}
						}
					}
				}
				var setupSerial = function() {
					obj.serial = null;
					try {
						obj.serial = serialConfig.transport({
							baud,
							onReady() {
								olderr = "";
								obj.error = null;
								log("[serialconfig:"+serialConfig.id+"] serial port "+port+" opened at "+baud+" baud 8N1");
								if (obj.tout) { clearTimeout(obj.tout); obj.tout = null; }
								obj._emitter.emit('ready');
							},
							onData,
							onDisconnect() {		// the transport reconnects (BLE)
								obj._emitter.emit('closed');
							},
							onError(err) {
								log("[serialconfig:"+serialConfig.id+"] serial port "+port+" error: "+err);
								obj.error = null;
								obj._emitter.emit('closed');
								obj.serial?.close();
								obj.serial = null;
								if (obj.tout) { clearTimeout(obj.tout); }
								obj.tout = setTimeout(function() {
									setupSerial();
								}, serialReconnectTime);
							}
						});
					}
					catch (err) {
						if (err.toString() !== olderr) {
							olderr = err.toString();
							log("[serialconfig:"+serialConfig.id+"] serial port "+port+" error: "+olderr);
						}
						var error = err.message || olderr;
						if (error !== obj.error) {		// once, not at each retry
							obj.error = error;
							obj._emitter.emit('error', error);
						}
						obj.tout = setTimeout(function() {
							setupSerial();
						}, serialReconnectTime);
					}
				}
				setupSerial();
				return obj;
			}());
			return connections[id];
		},
		close: function(id,done) {
			if (connections[id]) {
				if (connections[id].tout != null) {
					clearTimeout(connections[id].tout);
				}
				connections[id]._closing = true;
				connections[id].error = null;
				try {
					connections[id].serial?.close();
					connections[id]._emitter.emit('stopped');
					done();
				}
				catch(err) { }
				delete connections[id];
			}
			else {
				done();
			}
		}
	}
}());
