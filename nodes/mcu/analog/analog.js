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

let cache;		// support multiple nodes sharing the same pin, like the RPi implementation

function pinName(pin) {		// 13, or "gpio0/13" for {port: "gpio0", pin: 13}
	return (undefined === pin?.port) ? pin : pin.port + "/" + pin.pin;
}

class AnalogIn extends Node {
	#io;

	onStart(config) {
		super.onStart(config);

		cache ??= new Map;
		let io = cache.get(pinName(config.pin));
		if (!io) {
			const options = {
				pin: config.pin
			};
			if (config.resolution)
				options.resolution = config.resolution;
			io = new device.io.Analog(options);
			cache.set(pinName(config.pin), io);
		}
		this.#io = io;
	}
	onMessage(msg, done) {
		const io = this.#io;
		msg.resolution = io.resolution;
		msg.payload = io.read() / ((1 << msg.resolution) - 1);
		this.status({fill: "green", shape: "dot", text: msg.payload.toFixed(3)});
		done();
		return msg;
	}

	static type = "mcu_analog";
	static {
		RED.nodes.registerType(this.type, this);
	}
}
