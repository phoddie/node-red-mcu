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
	Serial port transport for the MCU serial nodes, using ECMA-419 Serial.
	Options are the Serial options (from device.serial or pins), with baud and the transport callbacks.
*/

import Timer from "timer";

class UARTTransport {
	#options;
	#serial;
	#pending = [];		// {bytes, offset, callback}
	#writable = 0;

	constructor(options) {
		this.#options = options;
		this.#open(options.baud);
		Timer.set(() => this.#options?.onReady());		// after the nodes using this port register their listeners
	}
	write(bytes, callback) {
		this.#pending.push({bytes, offset: 0, callback});
		this.#drain();
	}
	update(options, callback) {
		if (options.baudRate) {
			this.#serial.close();
			this.#open(options.baudRate);
		}
		callback?.();
	}
	flush() {
		this.#pending.length = 0;
		this.#serial.purge?.();
	}
	close() {
		this.#serial?.close();
		this.#serial = undefined;
		this.#pending.length = 0;
		this.#options = undefined;
	}

	#open(baud) {
		const {io, onReady, onData, onDisconnect, onError, ...options} = this.#options;
		this.#writable = 0;
		this.#serial = new device.io.Serial({
			...options,
			baud,
			format: "buffer",
			target: this,
			onReadable() {
				onData(new Uint8Array(this.read()));
			},
			onWritable(count) {
				this.target.#writable = count;
				this.target.#drain();
			},
			onError() {
				onError?.("disconnected");
			}
		});
	}
	#drain() {
		const pending = this.#pending;
		while (pending.length && (this.#writable > 0)) {
			const write = pending[0];
			const use = Math.min(this.#writable, write.bytes.length - write.offset);
			try {
				this.#serial.write(write.bytes.subarray(write.offset, write.offset + use));
			}
			catch (e) {
				pending.shift();
				write.callback?.(e);
				continue;
			}
			this.#writable -= use;
			write.offset += use;
			if (write.offset >= write.bytes.length) {
				pending.shift();
				write.callback?.();
			}
		}
	}
}

export default UARTTransport;
