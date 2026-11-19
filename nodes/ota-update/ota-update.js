/*
 * Copyright (c) 2023-2026  Moddable Tech, Inc.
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

import {Node} from "nodered";
import Modules from "modules";
import URL from "url";
// runtime import of "httpserver" and "ota"

// curl http://127.0.0.1/ota -X PUT -H "Content-Type: application/octet-stream" --data-binary '@xs_esp32.bin'

class OTAUpdateNode extends Node {
	#client;		// HTTP client of the pull in progress
	#push;			// HTTP connection of the push in progress
	#ota;			// update in progress
	#mode;			// its mode: "a" (append) or "w" (random access)
	#messages;		// it is from messages
	#http;			// HTTP pull and push are enabled

	onStart(config) {
		super.onStart(config);

		if (!device.update)
			return void this.status({fill: "red", shape: "ring", text: "OTA not supported"});

		this.#http = false !== config.http;
		if (this.#http && config.path) {
			if (!Modules.has("httpserver"))
				return void this.status({fill: "red", shape: "ring", text: "no httpserver!"});

			const Server = Modules.importNow("httpserver");
			Server.add("PUT", config.path.startsWith("/") ? config.path : ("/" + config.path), this, route);
		}
	}
	onMessage(msg, done) {
		if (!msg.url)
			return void this.#message(msg, done);

		if (!this.#http || !device.network?.http?.client)
			return void done("HTTP not available");

		this.cancel();		// OTA in progress: cancel and start new request

		const url = new URL(msg.url);
		if ("http:" !== url.protocol)
			return void done("http only");
		const options = {
			...device.network.http.client,
			host: url.hostname
		};
		if (url.port)
			options.port = parseInt(url.port);
		this.#client = new device.network.http.client.io(options);
		const request = this.#client.request({
			path: url.pathname,
			onHeaders(status, headers) {
				if (2 !== Math.idiv(status, 100))
					return void done("request failed with status " + status);

				this.node.begin({byteLength: headers.get("content-length")}, done);
			},
			onReadable(count) {
				this.node.append(this.read(count), done);
			},
			onDone(error) {
				if (this.node.end(error, done)) {
					msg.payload = "ota pull";
					this.node.send(msg);
				}
			}
		});
		request.node = this;
		this.status({fill: "yellow", shape: "ring", text: "node-red:common.status.connecting"});
	}
	#message(msg, done) {
		const {topic, parts, payload} = msg;
		const data = ArrayBuffer.isView(payload) || (payload instanceof ArrayBuffer);
		if (("begin" === topic) || (data && (0 === parts?.index))) {
			this.cancel();
			if (!this.begin(msg, done, true))
				return;
		}
		if (!this.#messages)
			return void done();

		if ("cancel" === topic) {
			this.#close();
			this.status({});
			return void done();
		}
		if (data && !this.append(payload, done, msg.offset))
			return;
		if (("end" === topic) || (parts && (parts.index === (parts.count - 1))) || (this.received >= this.byteLength)) {
			if (this.end(null, done)) {
				delete msg.parts;
				msg.payload = "ota message";
				this.send(msg);
			}
			return;
		}
		done();
	}
	begin(options, done, messages) {
		if (!messages)
			this.status({fill: "green", shape: "dot", text: "node-red:common.status.connected"});
		const byteLength = options.byteLength;
		if (undefined !== byteLength)
			this.byteLength = parseInt(byteLength);
		else
			delete this.byteLength;
		this.received = 0;
		this.#mode = options.mode ?? "a";

		let partition;
		try {
			partition = device.flash.open({
				path: options.partition ?? "nextota"
			});
			options = {
				partition,
				mode: this.#mode
			};
			if (undefined !== this.byteLength)
				options.byteLength = this.byteLength;
			this.#ota = device.update.open(options);
			this.#ota.partition = partition;
			this.#messages = messages;
			return true;
		}
		catch (e) {
			partition?.close();
			this.#fail(e, done);
		}
	}
	append(data, done, offset) {
		if (!this.#ota)
			return;

		try {
			if ("w" === this.#mode)
				this.#ota.write(data, offset);
			else
				this.#ota.write(data);
		}
		catch (e) {		// probably invalid OTA data
			return void this.#fail(e, done);
		}

		this.received += data.byteLength;
		if (undefined === this.byteLength)
			this.status({fill: "green", shape: "dot", text: this.received + " bytes"});
		else {
			const percent = Math.round((this.received / this.byteLength) * 10000) / 100;
			this.status({fill: "green", shape: "dot", text: percent + "%"});
		}
		return true;
	}
	end(error, done) {
		const ota = this.#ota;
		if (ota) {
			if (!error) {
				try {
					ota.complete();
				}
				catch (e) {
					error = e;
				}
			}
			error = error?.toString();
			this.status(error ? {fill: "red", shape: "ring", text: error} : {fill: "green", shape: "dot", text: "success"});
			done?.(error);
		}
		this.#close();		// complete does not release resources
		this.#push = undefined;		// its connection stays open to send the response

		return !!ota && !error;
	}
	cancel(push) {		// a new update, from the HTTP connection push if it is a push, replaces any in progress
		this.#push?.close();		// so the data still arriving for the push in progress cannot reach the new update
		this.#push = push;
		this.#close();
	}
	#fail(error, done) {
		this.#close();
		error = error.toString();
		this.status({fill: "red", shape: "ring", text: error});
		done?.(error);
	}
	#close() {		// releases the update. A push's connection is left open, to respond.
		this.#ota?.close();
		this.#ota?.partition?.close();
		this.#client?.close();
		this.#client = this.#ota = this.#messages = undefined;
	}

	static type = "ota-update";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

const route = Object.freeze({
	onRequest(request) {
		this.node.cancel(this);
		this.node.begin({byteLength: request.headers.get("content-length")});
	},
	onReadable(count) {
		this.node.append(this.read(count));
	},
	onResponse(response) {
		const success = this.node.end(null);

		response.status = success ? 200 : 500;
		response.headers.set("content-length", 0);
		this.respond(response);

		if (success)
			this.node.send({payload: "ota push"});
	},
	onError(e) {
		this.node.end(e ?? new Error("OTA failed"));
	}
});
