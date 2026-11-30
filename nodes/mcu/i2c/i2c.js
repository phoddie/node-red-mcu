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

// modeled on https://flows.nodered.org/node/node-red-contrib-i2c
//
// one i2c instnace active at a time; could cache more than one
//
import {Node} from "nodered";

let cache;

function getI2C(options, done) {
	const o = cache?.options;
	if (o &&
		(o.bus === options.bus) &&
		(o.clock === options.clock) &&
		(o.data === options.data) &&
		(o.hz === options.hz) &&
		(o.address === options.address)) {
		return cache;
	}
	cache?.close();
	cache = null;

	if (options.bus) {
		const o = globalThis.device.i2c?.[options.bus];
		if (!o) return; 

		cache = new (o.io)({
			...o,
			hz: options.hz,
			address: options.address
		});
	}
	else {
		const I2C = globalThis.device?.io?.I2C;
		if (!I2C) return;
		
		cache = new I2C(options);
	}

	cache.options = options;

	return cache;
}

/*
	This node will request data from a given device.
	The address and command can both be set in the dialog screen or
		dynamically with msg.address and msg.command.
	This node outputs the result as a buffer in msg.payload and
		places the address in msg.address and command in msg.command.
*/

class I2CInNode extends Node {
	#options;
	#bytes;
	#command;

	onStart(config) {
		super.onStart(config);

		this.#options = config.options;
		this.#bytes = config.bytes;
		this.#command = config.command;
	}
	onMessage(msg, done) {
		let options = this.#options;
		if ((undefined === options.address) && (undefined !== msg.address)) {
			options = {
				...options,
				address: msg.address
			};
		}

		try {
			if (undefined === options.address)
				throw new Error("address not set");
			const i2c = getI2C(options);
			if (!i2c)
				return void done();

			const bytes = this.#bytes ?? parseInt(msg.bytes);
			if (!(bytes > 0))
				throw new Error("number of bytes to read not set");

			const command = this.#command ?? msg.command;
			if (undefined != command)		// null or undefined
				i2c.write(Uint8Array.of(command), false);

			const payload = new Uint8Array(i2c.read(bytes));
			msg.payload = (1 === bytes) ? payload[0] : payload;		// one byte is a number in the message
			msg.address = options.address;
			msg.command = command ?? NaN;
			msg.size = payload.length;

			done();
			this.status({});

			return msg;
		}
		catch (e) {
			done(e);
			this.status({fill: "red", shape: "ring", text: "node-red:common.status.error"});
		}
	}

	static type = "mcu_i2c_in";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

/*
	This node will send a given String/array/buffer to a given device.
		The address and command can both be set in the dialog screen or
		dynamically with msg.address and msg.command. The payload can be
		set statically or dynamically (using msg.payload).

	This payload can be a Buffer, Array, String or Integer. When you use integers
		the number of bytes to send is important and can be set between 0 and 31 bytes.

	Since v0.5.0 - you can daisychain this node, the input msg is sent unchanged to the next node.
*/

class I2COutNode extends Node {
	#options;
	#bytes;
	#command;
	#getter;

	onStart(config) {
		super.onStart(config);

		this.#options = config.options;
		this.#bytes = config.bytes;
		this.#command = config.command;
		this.#getter = config.getter;
	}
	onMessage(msg, done) {
		let options = this.#options;
		if ((undefined === options.address) && (undefined !== msg.address)) {
			options = {
				...options,
				address: msg.address
			};
		}

		try {
			if (undefined === options.address)
				throw new Error("address not set");
			const i2c = getI2C(options);
			if (!i2c)
				return void done();

			let payload = this.#getter(msg), data;
			switch (typeof payload) {
				case "number": {
					const bytes = this.#bytes ?? parseInt(msg.bytes);
					if (!(bytes >= 0))
						throw new Error("number of bytes to send not set");
					if (!bytes)		// as Node-RED: only the command
						break;
					data = new Uint8Array(bytes);
					payload = Math.trunc(payload);
					for (let i = 0; i < bytes; i++) {
						data[i] = payload % 256;
						payload = Math.floor(payload / 256);
					}
					} break;
				case "string":
					data = new Uint8Array(ArrayBuffer.fromString(payload));
					break;
				case "object":
					if (Array.isArray(payload))
						data = Uint8Array.from(payload);
					else if (payload instanceof Uint8Array)
						data = payload;
					else if (ArrayBuffer.isView(payload))
						data = new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
					else if (payload instanceof ArrayBuffer)
						data = new Uint8Array(payload);
					break;
			}

			const command = this.#command ?? msg.command;
			if (undefined != command) {
				const block = new Uint8Array(1 + (data?.length ?? 0));
				block[0] = command;
				if (data)
					block.set(data, 1);
				data = block;
			}
			if (data)
				i2c.write(data);

			done();
			this.status({});

			return msg;
		}
		catch (e) {
			done(e);
			this.status({fill: "red", shape: "ring", text: "node-red:common.status.error"});
		}
	}

	static type = "mcu_i2c_out";
	static {
		RED.nodes.registerType(this.type, this);
	}
}
