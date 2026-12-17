/*
 * Copyright (c) 2022-2026  Moddable Tech, Inc.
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
import Timer from "timer";

let cache;		// support multiple nodes sharing the same pin, like the RPi implementation

function pinName(pin) {		// 13, or "gpio0/13" for {port: "gpio0", pin: 13}
	return (undefined === pin?.port) ? pin : pin.port + "/" + pin.pin;
}

class DigitalInNode extends Node {
	#timer;

	onStart(config) {
		super.onStart(config);

		const Digital = device.io.Digital;

		if (config.debounce)
			Object.defineProperty(this, "debounce", {value: config.debounce});

		const edge = config.edge;
		const invert = config.invert ?? 0;

		cache ??= new Map;
		let io = cache.get(pinName(config.pin));
		if (io) {
			if ((io.mode !== config.mode) || (io.edge !== edge) || (io.invert !== invert))
				return void this.status({fill: "red", shape: "ring", text: "mismatch"});
			io.readers.push(this);
		}
		else {
			io = new Digital({
				pin: config.pin,
				mode: Digital[config.mode],
				activeLow: invert,
				edge: Digital.Rising | Digital.Falling,
				onReadable() {
					this.readers.forEach(reader => {
						if (!reader.#timer) {
							reader.#timer = Timer.set(() => {
								const payload = this.read();

								reader.#timer = undefined;
								reader.status({fill: "green", shape: "dot", text: payload.toString()});

								if ((payload && (io.edge & 1)) || (!payload && (io.edge & 2))) {
									reader.send({
										payload,
										topic: "gpio/" + pinName(this.pin)
									});
								}
							}, reader.debounce ?? 0);
							reader.status({fill: "yellow", shape: "dot", text: "debounce"});
						}

						if (reader.debounce)
							Timer.schedule(reader.#timer, reader.debounce); 
					});
				}
			});
			io.mode = config.mode;
			io.edge = edge;
			io.invert = invert;
			io.pin = config.pin;
			io.readers = [this];
			cache.set(pinName(config.pin), io);
		}

		if (config.initial) {
			const payload = io.read();
			this.send({
				payload,
				topic: "gpio/" + pinName(config.pin)
			});
			this.status({fill: "green", shape: "dot", text: payload.toString()});
		}
	}

	static type = "mcu_digital_in";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class DigitalOutNode extends Node {
	#io;

	onStart(config) {
		super.onStart(config);

		cache ??= new Map;
		let io = cache.get(pinName(config.pin));

		if (io) {
			if (io.mode !== config.mode)
				return void this.status({fill: "red", shape: "ring", text: "mismatch"});
			this.#io = io;
		}
		else {
			const options = {
				pin: config.pin,
				mode: device.io.Digital[config.mode],
				activeLow: config.invert ?? 0
			};
			if (undefined !== config.initial)
				options.initialValue = config.initial;
			this.#io = io = new device.io.Digital(options);

			io.mode = config.mode;
			cache.set(pinName(config.pin), io);
		}
	}
	onMessage(msg, done) {
		if (this.#io) {
			let payload = msg.payload;
			if ("true" === payload)
				payload = true;
			else if ("false" === payload)
				payload = false;
			const out = Number(payload);
			if ((out >= 0) && (out <= 1)) {
				const value = (1 === out) ? 1 : 0;
				this.#io.write(value);
				this.status({fill:"green", shape:"dot", text: value.toString()});
			}
			else
				this.warn("Invalid input: " + out);
		}
		done();
	}

	static type = "mcu_digital_out";
	static {
		RED.nodes.registerType(this.type, this);
	}
}
