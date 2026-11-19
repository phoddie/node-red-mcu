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
	Serial port transport for the MCU serial nodes: a Bluetooth LE peripheral with the Nordic UART Service, using ECMA-419 GATTServer.
	Centrals write to the RX characteristic; data is sent by notifying the TX characteristic to subscribed centrals.
	The port is ready while at least one central is subscribed. The name is advertised in the scan response.
*/

import {GATTServer} from "embedded:io/bluetoothle/peripheral";
import {SERVICE, RX, TX} from "mcu/serial/ble/uuids";

class BLEPeripheralTransport {
	#options;
	#server;
	#characteristic;		// TX
	#connections = [];		// subscribed to TX
	#pending = [];		// {bytes, offset, callback}
	#busy = 0;		// outstanding notifications

	constructor(options) {
		this.#options = options;
		const properties = GATTServer.properties;
		const transport = this;		// characteristic callbacks are invoked with the GATTServerCharacteristic as this, which has no target
		this.#server = new GATTServer({
			target: this,
			services: [{
				uuid: SERVICE,
				characteristics: [
					{
						uuid: RX,
						properties: properties.write | properties.writeWithoutResponse,
						onWrite: value => {
							this.#options?.onData(new Uint8Array(value));
						}
					},
					{
						uuid: TX,
						properties: properties.notify,
						onSubscribe(connection) {
							transport.#characteristic = this;
							transport.#connections.push(connection);
							if (1 === transport.#connections.length)
								transport.#options?.onReady();
							transport.#drain();
						},
						onUnsubscribe: connection => {
							this.#remove(connection);
						}
					}
				]
			}],
			onReady() {
				const advertisement = {
					flags: GATTServer.advertise.generalDiscoverable | GATTServer.advertise.bleOnly,
					services: [SERVICE]
				};
				const name = this.target.#options?.name;
				if (name)
					this.startAdvertising(advertisement, {name});		// the 128-bit UUID leaves little room in the advertisement
				else
					this.startAdvertising(advertisement);
			},
			onDisconnect(connection) {
				this.target.#remove(connection);
			}
		});
	}
	write(bytes, callback) {
		if (!this.#connections.length)
			return;		// as in Node-RED: a write to a port that is not open waits for it to open, which it does not
		this.#pending.push({bytes, offset: 0, callback});
		this.#drain();
	}
	update(options, callback) {
		callback?.();
	}
	flush() {
		this.#pending.length = 0;
	}
	close() {
		this.#server?.close();
		this.#server = undefined;
		this.#connections.length = 0;
		this.#pending.length = 0;
		this.#options = undefined;
	}

	#remove(connection) {
		const index = this.#connections.indexOf(connection);
		if (index < 0)
			return;
		this.#connections.splice(index, 1);
		if (this.#connections.length)
			return;
		const pending = this.#pending.splice(0);
		pending.forEach(write => write.callback?.("not connected"));
		this.#options?.onDisconnect();
	}
	#drain() {
		if (this.#busy || !this.#pending.length || !this.#connections.length)
			return;

		const write = this.#pending[0];
		const connections = this.#connections.slice();
		const maximumWrite = Math.min(...connections.map(connection => connection.maximumWrite ?? 20));
		const chunk = write.bytes.subarray(write.offset, write.offset + maximumWrite);
		let failure;
		this.#busy = connections.length;
		for (const connection of connections) {
			try {
				connection.notify(this.#characteristic, chunk, error => {
					failure ??= error;
					if (!--this.#busy)
						this.#written(write, chunk.length, failure);
				});
			}
			catch (e) {
				failure ??= e;
				if (!--this.#busy)
					this.#written(write, chunk.length, failure);
			}
		}
	}
	#written(write, length, error) {
		if (this.#pending[0] !== write)		// flushed or disconnected
			return void this.#drain();
		write.offset += length;
		if (error || (write.offset >= write.bytes.length)) {
			this.#pending.shift();
			write.callback?.(error);
		}
		this.#drain();
	}
}

export default BLEPeripheralTransport;
