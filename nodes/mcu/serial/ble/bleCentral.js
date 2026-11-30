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
	Serial port transport for the MCU serial nodes: a Bluetooth LE central connected to a peripheral with the Nordic UART Service,
	using ECMA-419 GAPClient and GATTClient.
	The peripheral is the first found whose name or address matches the name option, or, with no name, the first advertising the service.
	Data is sent by writing the RX characteristic and received from notifications of the TX characteristic.
	When the connection is lost, or a scan fails, it scans again.

	The ports share one scan: a GAPClient scans for one client at a time. With one port waiting, the scan filters for the service
	on the host, as before; with more, it is not filtered and each port matches what is found. A peripheral that one port is
	connected or connecting to is not given to another. The scan pauses while a port connects: Zephyr cannot connect while scanning,
	and there is one connection attempt at a time.
*/

import {GAPClient, GATTClient} from "embedded:io/bluetoothle/central";
import Timer from "timer";
import {SERVICE, RX, TX} from "mcu/serial/ble/uuids";

const rescanDelay = 1000;
const retryDelay = 5;		// ms before sending a chunk again when the central's buffers are full
const noResponse = Object.freeze({response: false});		// a write command: faster, not acknowledged

// shared by the ports. Module variables, not static fields: this module is preloaded, which freezes what it creates (the Sets are created at runtime)
let waiting;		// ports scanning for their peripheral
let inUse;			// addresses of the peripherals that ports are connected or connecting to
let scanner;
let filtered;		// scanner filters for the service on the host
let connecting;		// the port connecting, while the scan pauses
let retry;			// timer to scan again after a scan fails

class BLECentralTransport {
	#options;
	#address;
	#client;
	#rx;
	#tx;
	#connected = false;
	#pending = [];		// {bytes, offset, callback, withoutResponse}
	#busy = false;
	#timer;
	#retry;

	constructor(options) {
		this.#options = options;
		BLECentralTransport.#wait(this);
	}
	write(bytes, callback, options) {
		if (!this.#connected)
			return;		// as in Node-RED: a write to a port that is not open waits for it to open, which it does not
		this.#pending.push({bytes, offset: 0, callback, withoutResponse: options?.withoutResponse});
		this.#drain();
	}
	update(options, callback) {
		callback?.();
	}
	flush() {
		this.#pending.length = 0;
	}
	close() {
		this.#options = undefined;
		Timer.clear(this.#timer);
		this.#timer = undefined;
		Timer.clear(this.#retry);
		this.#retry = undefined;
		this.#client?.close();
		this.#client = undefined;
		this.#connected = false;
		this.#pending.length = 0;
		waiting?.delete(this);
		this.#release();
		BLECentralTransport.#update();
	}

	static #wait(port) {
		waiting ??= new Set;
		waiting.add(port);
		this.#update();
	}
	static #update() {		// starts, restarts, or stops the scan for the ports waiting
		const size = waiting?.size ?? 0;
		const filter = (1 === size) && !waiting.values().next().value.#options.name;		// the name is in the scan response, which does not include the service
		if (scanner && (connecting || !size || (filter !== filtered))) {
			scanner.close();
			scanner = undefined;
		}
		if (scanner || connecting || !size || retry)
			return;
		filtered = filter;
		try {
			scanner = new GAPClient({
				...(filter ? {services: [SERVICE]} : {}),
				onReadable(count) {
					BLECentralTransport.#found(this, count);
				},
				onError() {		// for example, while a previous connection is closing: scan again
					BLECentralTransport.#failed(this);
				}
			});
		}
		catch {		// for example, another GAPClient is scanning
			this.#failed();
		}
	}
	static #found(from, count) {
		inUse ??= new Set;
		while ((from === scanner) && count--) {
			const advertisement = from.read();
			if (!advertisement)
				break;
			const address = advertisement.address;
			if (inUse.has(address))
				continue;
			for (const port of waiting) {
				if (!port.#matches(advertisement))
					continue;
				waiting.delete(port);
				inUse.add(address);
				port.#address = address;
				connecting = port;
				this.#update();		// pauses the scan
				port.#connect(address);
				return;
			}
		}
	}
	static #failed(from) {
		if (from && (from !== scanner))
			return;
		scanner?.close();
		scanner = undefined;
		Timer.clear(retry);
		retry = Timer.set(() => {
			retry = undefined;
			this.#update();
		}, rescanDelay);
	}
	#matches(advertisement) {
		const name = this.#options.name;
		if (name)
			return (advertisement.name === name) || (advertisement.address === name);
		return filtered || (advertisement.services?.some(service => SERVICE === service.toLowerCase()) ?? false);
	}
	#attempted() {		// the connection attempt is over
		if (connecting === this) {
			connecting = undefined;
			BLECentralTransport.#update();		// resumes the scan
		}
	}
	#release() {		// the connection failed or is lost
		if (this.#address) {
			inUse?.delete(this.#address);
			this.#address = undefined;
		}
		this.#attempted();
	}
	#connect(address) {
		try {
			this.#client = new GATTClient({
				address,
				mtu: 247,
				target: this,
				onReady() {
					this.getPrimaryServices([SERVICE], (error, services) => {
						if (error || !services?.length)
							return void this.target.#lost();
						this.getCharacteristics(services[0], [RX, TX], (error, characteristics) => {
							if (error)
								return void this.target.#lost();
							for (const characteristic of characteristics) {
								const uuid = characteristic.uuid.toLowerCase();
								if (RX === uuid)
									this.target.#rx = characteristic;
								else if (TX === uuid)
									this.target.#tx = characteristic;
							}
							if (!this.target.#rx || !this.target.#tx)
								return void this.target.#lost();
							this.subscribe(this.target.#tx, error => {
								if (error)
									return void this.target.#lost();
								this.target.#attempted();
								this.target.#connected = true;
								this.target.#options?.onReady();
								this.target.#drain();
							});
						});
					});
				},
				onReadable(count) {
					while (count--) {
						const value = this.read();
						if (!value)
							break;
						if (value.handle === this.target.#tx?.handle)
							this.target.#options?.onData(new Uint8Array(value));
					}
				},
				onError() {
					this.target.#lost();
				}
			});
		}
		catch {
			this.#lost();		// scan again
		}
	}
	#lost() {
		if (!this.#options)
			return;
		const connected = this.#connected;
		this.#connected = false;
		this.#busy = false;
		Timer.clear(this.#retry);
		this.#retry = undefined;
		this.#rx = this.#tx = undefined;
		this.#client?.close();
		this.#client = undefined;
		this.#release();
		const pending = this.#pending.splice(0);
		pending.forEach(write => write.callback?.("not connected"));
		if (connected)
			this.#options.onDisconnect();
		Timer.clear(this.#timer);
		this.#timer = Timer.set(() => {
			this.#timer = undefined;
			if (this.#options)
				BLECentralTransport.#wait(this);
		}, rescanDelay);
	}
	#drain() {
		if (this.#busy || !this.#pending.length || !this.#connected)
			return;

		const client = this.#client;
		const write = this.#pending[0];
		const chunk = write.bytes.subarray(write.offset, write.offset + (client.maximumWrite ?? 20));
		this.#busy = true;
		const written = error => {
			if (client !== this.#client)		// connection lost
				return;
			if ("would block" === error?.message) {		// the central's buffers are full: send the chunk again
				this.#retry = Timer.set(() => {
					this.#retry = undefined;
					this.#busy = false;
					this.#drain();
				}, retryDelay);
				return;
			}
			this.#busy = false;
			this.#written(write, chunk.length, error);
		};
		try {
			if (write.withoutResponse)
				client.write(this.#rx, chunk, noResponse, written);
			else
				client.write(this.#rx, chunk, written);
		}
		catch (e) {		// the client is closing, so no write can succeed (failing them one by one would recurse once per write)
			this.#busy = false;
			const pending = this.#pending.splice(0);
			pending.forEach(write => write.callback?.(e));
		}
	}
	#written(write, length, error) {
		if (this.#pending[0] !== write)		// flushed
			return void this.#drain();
		write.offset += length;
		if (error || (write.offset >= write.bytes.length)) {
			this.#pending.shift();
			write.callback?.(error);
		}
		this.#drain();
	}
}

export default BLECentralTransport;
