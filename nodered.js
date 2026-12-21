/*
 * Copyright (c) 2022-2026 Moddable Tech, Inc.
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

import Timer from "timer";
import deepEqual from "deepEqual";
import structuredClone from "structuredClone";
import Modules from "modules";
import config from "mc/config";

const nodeClasses = new Map;
let compatibilityClasses;
let msgQueue;
export const configFlowID = "__config";
const globalContextID = "__global";

function generateId() {
	return native("xs_nodered_util_generateId").call(this);
}

class RED {
	static #compatibility = [];

	static settings = Object.freeze({
	});

	static _(msg /*, obj */) {	// https://nodered.org/docs/creating-nodes/i18n
		return msg;		// not localizing
	}
	static util = class {
		static cloneMessage = structuredClone;
		static compareObjects = deepEqual;
		static evaluateNodeProperty(/* inputField, inputFieldType, node, msg, callback */) {
			throw new Error;
		}
		static generateId = generateId;
		static getMessageProperty(msg, property) {
			if (property.startsWith("msg."))
				property = property.slice(4);
			return this.getObjectProperty(msg, property);
		}
		static getObjectProperty(obj, property) {
			if (property.indexOf(".") >= 0)
				throw new Error("unimplemented");
			return obj[property];
		}
		static setMessageProperty(msg, property, value, createMissing) {
			if (property.startsWith("msg."))
				property = property.slice(4);
			return this.setObjectProperty(msg, property, value, createMissing);
		}
		static setObjectProperty(obj, property, value, createMissing) {
			if ((property.indexOf(".") >= 0) || createMissing)
				throw new Error;
			obj[property] = value;
		}
		static ensureString(s) {
			const type = typeof s;
			if ("string" === type)
				return s;
			if ("object" === type) {
				if (s instanceof Uint8Array)
					return Buffer.prototype.toString.call(s);
				return JSON.stringify(s);
			}
			return "" + s;
		}
		static getSetting(node, name) {
			return node.getSetting(name);
		}
		static prepareJSONataExpression() {
			throw new Error("unimplemented");
		}
	}
	static nodes = class {
		static registerType(id, Node) {
			(compatibilityClasses ?? nodeClasses).set(id, Node);
		}
		static createNode(node, config) {		// most initialization done in class
			if (config?.credentials)
				node.credentials = config.credentials;
		}
		static getNode(id) {
			for (let flow of globalThis.flows.values()) {
				const node = flow.getNode(id);
				if (node)
					return node;
			}
		}
	}
	static mcu = class {
		static debugging() {
			return native("xs_nodered_util_debugging").call(this);
		}
		static getNodeConstructor(type) {
			const Class = nodeClasses.get(type);
			if (!Class) {	
				const msg = `Unsupported Node "${type}"`; 
				trace(msg, "\n");
				throw new Error(msg);
			}
			return Class;
		}
		static enqueue(msg, target) {
			msg = RED.util.cloneMessage(msg);
			msg._target = target;
			if (msgQueue.first) {
				msgQueue.last._next = msg;
				msgQueue.last = msg;
			}
			else {
				msgQueue.first = msgQueue.last = msg;
				Timer.schedule(msgQueue.timer, 0, 5000);
			}
		}
		static deliver() {
			Timer.schedule(msgQueue.timer);

			let current = msgQueue.first;
			msgQueue.first = msgQueue.last = undefined;
			while (current) {
				const next = current._next, target = current._target;
				delete current._next; 
				delete current._target; 
				try {
					target.receive(current, target.makeDone(current));
				}
				catch (e) {
					target.error(e, current);
				}
				current = next;
			}
		}
		static stop() {
			for (const flow of globalThis.flows.values()) {
				for (const node of flow.nodes()) {
					try {
						node.onStop?.();
					}
					catch (e) {
						node.error(e);
					}
				}
			}
		}
	}

	static build(builder) {
		const flows = new Map;
		globalThis.flows = flows;		// not ideal (gives FunctionNode access to all flows)
		msgQueue = {first: undefined, last: undefined, timer: Timer.repeat(() => RED.mcu.deliver(), 5000, 5000)};

		if (config.noderedmcu?.editor)
			trace.left('{"state": "building"}', "NR_EDITOR");

		globalThis.globalContext = new Context(globalContextID);

		if (this.#compatibility.length) {
			compatibilityClasses ??= new Map;
			this.#compatibility.forEach(f => f(RED));
			this.#compatibility.length = 0;
		}

		builder.build(
			flows,
			(id, name, env) => {
				const flow = new Flow(id, name, env);
				flows.set(id, flow);
				return flow;
			},
			(type, id, name, flow) => {
				let Class = nodeClasses.get(type) ?? compatibilityClasses?.get(type);
				if (!Class) {	
					trace(`Disabling unsupported node type "${type}"!\n`);
					Class = UnknownNode;
				}

				if (Object.prototype.isPrototypeOf.call(Node, Class))		// Node.isPrototypeOf(Class)
					flow.addNode(new Class(id, flow, name));
				else
					flow.addNode(new CompatibiltyNode(id, flow, name, Class));
			}
		);

		if (config.noderedmcu?.editor)
			trace.left('{"state": "ready"}', "NR_EDITOR");

		return flows;
	}

	static addCompatibility(module) {
		this.#compatibility.push(module);
	}
}

function unsupported(what) {
	throw new Error(`context: ${what} unsupported`);
}
function checkName(name) {
	if ("string" !== typeof name)
		unsupported(Array.isArray(name) ? "array of keys" : "non-string key");
	if ((name.indexOf(".") >= 0) || (name.indexOf("[") >= 0))
		unsupported(`property path "${name}"`);
}

class Context extends Map {
	constructor(id) {
		super();
		if (id.length > 15) {
			// convert 16 character Node-RED ID to no more than 15 characters so it works with ESP-IDF NVS (15 character domain key name limit)
			// eventually this might want to be platform dependent to accomodate the different constraints of each platfornm
			id = parseInt(id.substring(0, 8), 16).toString(36) + "-" + parseInt(id.substring(8, 16), 16).toString(36) 
		}
		Object.defineProperty(this, "id", {value: id});
	}
	get(name, store, callback) {
		checkName(name);
		if (("function" === typeof store) || (undefined !== callback))
			unsupported("callback");

		if ("file" === store) {
			store = device.keyValue.open({path: this.id.toUpperCase()});
			let value = store.read(name);
			store.close();
			if (!(value instanceof ArrayBuffer))
				return;

			let view = new DataView(value);
			switch (view.getUint8(0)) {
				case 1:		// Number
					value = view.getFloat64(1);
					break;

				case 2:		// JSON
					value = String.fromArrayBuffer(value, 1);
					view = undefined;
					value = JSON.parse(value);
					break;
				
				case 3:		// Buffer
					value = new Uint8Array(view.buffer, 1);
					break;

				case 4:		// boolean
					value = !!view.getUint8(1);
					break;

				case 5:		// string
					value = String.fromArrayBuffer(value, 1)
					break;

				default:
					throw new Error("unexpected type tag");
			}
			return value;
		}

		return super.get(name); 
	}
	set(name, value, store, callback) {
		checkName(name);
		if (("function" === typeof store) || (undefined !== callback))
			unsupported("callback");

		if ("file" === store) {
			store = device.keyValue.open({path: this.id.toUpperCase()});
			switch (typeof value) {
				case "number": {
						const buffer = new DataView(new ArrayBuffer(8 + 1))
						buffer.setUint8(0, 1);
						buffer.setFloat64(1, value);
						value = buffer.buffer;
					} break;

				case "boolean":
					value = Uint8Array.of(4, value ? 1 : 0);
					break;

				case "string":
					value = ArrayBuffer.fromString("\u0005" + value);
					break;

				case "object":
					if (value instanceof Uint8Array) {		// Buffer
						const buffer = new Uint8Array(value.length + 1);
						buffer[0] = 3;
						buffer.set(value, 1);
						value = buffer.buffer;
					}
					else {		// JSON
						value = "\u0002" + JSON.stringify(value);
						value = ArrayBuffer.fromString(value);
					}
					break;

				case "undefined":		// delete when value missing
					store.delete(name);
					store.close();
					return;
				
				default:
					throw new Error(`can't store ${typeof value}`);
			}
			store.write(name, value);
			store.close();
		}
		else {
			if (undefined === value)
				return super.delete(name);
			return super.set(name, value);
		}
	}
	delete(name, store) {
		checkName(name);

		if ("file" === store) {
			store = device.keyValue.open({path: this.id.toUpperCase()});
			store.delete(name);
			store.close();
		}
		else
			super.delete(name);
	}
	keys(store, callback) {
		if (("function" === typeof store) || (undefined !== callback))
			unsupported("callback");

		if ("file" === store) {
			store = device.keyValue.open({path: this.id.toUpperCase()});
			const result = [...store];
			store.close();
			return result;
		}

		return [...super.keys()];
	}
}

function nop() {
}

class Flow extends Map {
	constructor(id, name, env) {
		super();
		const properties = {
			id: {value: id},
			context: {value: new Context(id)}
		};
		if (name)
			properties.name = {value: name};
		if (env)
			properties.env = {value: env};
		Object.defineProperties(this, properties);
	}
	addNode(node) {
		super.set(node.id, node);
	}
	getSetting(name) {
        if ("NR_FLOW_NAME" === name)
            return this.name;
        if (("NR_FLOW_ID" === name) || ("NR_NODE_PATH" === name))
            return this.id;

		if (name.startsWith("$parent."))
			return "";

		return this.env?.[name] ?? "";
	}
	static {
		this.prototype.getNode = this.prototype.get;
		this.prototype.nodes = this.prototype.values;
	}
}

export class Node {
	#outputs = Node.noOutputs;
	#flow;

	constructor(id, flow, name) {
		this.#flow = flow;
		Object.defineProperty(this, "id", {value: id});
		if (name)
			this.name = name;
	}
	onStart(config) {
		if (config.g)
			Object.defineProperty(this, "group", {value: this.#flow.getNode(config.g)});
		const wires = config.wires;
		if (wires) {
			this.#outputs = wires.map(wire => wire.map(target => this.#flow.getNode(target)));
			if (!config.dones && !config.errors && !config.statuses)
				return;
		}
		else {
			if (!config.dones && !config.errors && !config.statuses)
				return;
			this.#outputs = [];
		}
		if (config.statuses)
			this.#outputs.statuses = config.statuses.map(target => this.#flow.getNode(target));
		if (config.dones)
			this.#outputs.dones = config.dones.map(target => this.#flow.getNode(target));
		if (config.errors)
			this.#outputs.errors = config.errors.map(target => this.#flow.getNode(target));
	}
	onMessage(/* msg */) {
	}
	send(msg) {
		const outputs = this.#outputs;
		if (!outputs.length)
			return;

		if (Array.isArray(msg)) {
			const length = Math.min(msg.length, outputs.length);
			for (let j = 0; j < length; j++) {
				for (let i = 0, wires = outputs[j], length = wires.length; i < length; i++) {
					const m = msg[j];
					if (Array.isArray(m)) {
						for (let k = 0, length = m.length; k < length; k++) {
							m[k]._msgid ??= generateId();
							RED.mcu.enqueue(m[k], wires[i]);
						}
					}
					else if (m) {
						m._msgid ??= generateId();
						RED.mcu.enqueue(m, wires[i]);
					}
				}
			}
		}
		else {
			msg._msgid ??= generateId();
			for (let i = 0, wires = outputs[0], length = wires.length; i < length; i++)
				RED.mcu.enqueue(msg, wires[i]); 
		}
	}
	receive(msg, done) {
		//@@ queue if not ready
		const result = this.onMessage(msg, done);
		if (result)
			return this.send(result);
	}
	status(status) {
		if (config.noderedmcu?.editor)
			trace.left(JSON.stringify({status}), this.id);

		const statuses = this.#outputs.statuses;
		if (!statuses)
			return;

		const msg = {
			status: {
				...status,
				source: {
					id: this.id,
					type: this.constructor.type,
					name: this.name
				}
			}
		};

		for (let i = 0, length = statuses.length; i < length; i++)
			RED.mcu.enqueue(msg, statuses[i]);
	}
	done(msg) {
		this.makeDone(msg)();
	}
	getSetting(name) {
        if ("NR_NODE_NAME" === name)
			return this.name;
        if ("NR_NODE_ID" === name)
			return this.id;
		if ("NR_NODE_PATH" === name)
			return this.#flow.getSetting(name) + "/" + this.id; 

		const parent = this.group ?? this.#flow;
		return parent.getSetting(name);
	}
	log(msg) {
		this.trace(msg);
	}
	warn(warn) {
		if (config.noderedmcu?.editor)
			trace.left(JSON.stringify({warn: {warn}}), this.id);
		this.trace(`(warning: ${warn})`);
	}
	error(error, msg) {
		if (config.noderedmcu?.editor)
			trace.left(JSON.stringify({error: {error: String(error)}}), this.id);
		if (msg && ("object" === typeof msg))		// only error with message goes to Catch nodes
			this.makeDone(msg)(error);
		else
			this.trace(`(error: ${error})`);
	}
	debug(msg) {
		this.trace(msg);
	}
	trace(msg) {
		trace(msg, "\n");
	}
	get outputCount() {
		return this.#outputs.length;
	}
	get flow() {
		return this.#flow.context;
	}
	makeDone(msg) {
		if (this.#outputs.dones || this.#outputs.errors) {
			const source = this;
			return function(error) {
				if (error) {
					if (msg.error)
						msg._error = msg.error;		// "If the message already had a msg.error property when the node reported the error, that property will be moved to msg._error."
					msg.error = {
						message: error.toString(),
						source: {
							id: source.id,
							type: source.constructor.type,
							name: source.name ?? "",
							count: 1		//@@ recursion counter	
						}
					}
				}
				for (let i = 0, dones = error ? source.#outputs.errors : source.#outputs.dones, length = dones ? dones.length : 0; i < length; i++) {
					RED.mcu.enqueue(msg, dones[i]);
				}
			}
		}
		
		return nop;
	}
	onCommand(options) {
		trace(`Node ${this.id} ignored: ${options.command}\n`);
	}

	static {
		this.noOutputs = Object.freeze([]);
	}
}

class UnknownNode extends Node {
	onStart() {}	// so outputs are not needlessly connected
	receive() {}
	send() {}

	static type = "unknown";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class Group extends Node {
	#env;

	onStart(config) {
		super.onStart(config);
		this.#env = config.env;
	}
	getSetting(name) {
		if ("NR_GROUP_NAME" == name)
			return this.name;
		if ("NR_GROUP_ID" == name)
			return this.id;

		if (name.startsWith("$parent."))
			return super.getSetting(name.slice(8));

		return this.#env?.[name] ?? super.getSetting(name); 
	}

	static type = "group";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

function isIdentifier(key) {
	const length = key.length;
	for (let i = 0; i < length; i++) {
		const c = key.charCodeAt(i);
		if (!(((c >= 97) && (c <= 122)) || ((c >= 65) && (c <= 90)) || (95 === c) || (i && (c >= 48) && (c <= 57))))		// a-z, A-Z, _, 0-9
			return false;
	}
	return length > 0;
}

function inspect(value, depth = 0) {		// Node.js util.inspect on one line, for the Debug node status: only enough to fill its 32 characters
	switch (typeof value) {
		case "string": {
			const quote = value.includes("'") ? '"' : "'";
			return quote + value.slice(0, 32) + quote;
		}
		case "object":
			if (null !== value)
				break;
			// fallthrough
		default:
			return String(value);
	}
	if (value instanceof Uint8Array)		// Node-RED: Buffer
		return `<Buffer ${Array.from(value.subarray(0, 9), byte => byte.toString(16).padStart(2, "0")).join(" ")}>`;
	if (value instanceof Date)
		return value.toISOString();

	const array = Array.isArray(value);
	if (depth > 2)
		return array ? "[Array]" : "[Object]";
	const keys = array ? undefined : Object.keys(value), length = array ? value.length : keys.length;
	if (!length)
		return array ? "[]" : "{}";
	let result = "";
	for (let i = 0; (i < length) && (result.length <= 32); i++) {
		if (i)
			result += ", ";
		if (array)
			result += inspect(value[i], depth + 1);
		else {
			const key = keys[i];
			result += (isIdentifier(key) ? key : inspect(key)) + ": " + inspect(value[key], depth + 1);
		}
	}
	return array ? `[ ${result} ]` : `{ ${result} }`;
}

class DebugNode extends Node {
	#property;
	#getter;
	#console;
	#sidebar;
	#toStatus;
	#statusAuto;
	#statusVal;
	#oldStatus = {};
	#active;

	onStart(config) {
		super.onStart(config);

		this.#property = config.property;
		this.#getter = config.getter;
		this.#console = config.console;
		this.#sidebar = config.tosidebar;
		this.#toStatus = config.tostatus;
		this.#statusAuto = "auto" === config.statusType;
		this.#statusVal = config.statusVal;
		this.#active = config.active
	}
	onMessage(msg, done) {
		// to prevent endless loops -> 21-debug.js:123
		if (msg.status?.source?.id === this.id) {
			done();
			return;
		}

		if (this.#toStatus) {
			const output = this.#statusVal(msg);
			let fill = "grey", shape = "dot", text;
			if (output?.fill && output.shape && output.text)
				({fill, shape, text} = output);
			else
				text = ("string" === typeof output) ? output : inspect(output);
			if (this.#statusAuto) {
				if (msg.error) {
					fill = "red";
					text = msg.error.message;
				}
				if (msg.status) {
					fill = msg.status.fill || "grey";
					shape = msg.status.shape || "ring";
					text = msg.status.text || "";
				}
			}
			if (text?.length > 32)
				text = text.slice(0, 32) + "...";
			if ((this.#oldStatus.text !== text) || (this.#oldStatus.shape !== shape) || (this.#oldStatus.fill !== fill)) {
				this.#oldStatus = {fill, shape, text};
				this.status(this.#oldStatus);
			}
		}

		if (!this.#active) {
			done();
			return;
		}

		// Feed msg back to the editor
		if (config.noderedmcu?.editor)
			trace.left(JSON.stringify({input: msg}, this.replacer), this.id);

		// Process msg for xsbug
		let value = this.#getter(msg);

		if (this.#console)
			trace("<warn>", ("object" === typeof value) ? JSON.stringify(value, this.replacer) : value, "\n");

		if (this.#sidebar) {
			value = this.#property ? {[this.#property]: value} : msg;
			value = {
				...value,
				source: {		//@@ not sure about this.... for example... overwrites the source of status & catch nodes.
					id: this.id,
					type: this.constructor.type,
					name: this.name
				} 
			};
			trace("<info>", JSON.stringify(value, this.replacer), "\n");
		}

		done();
	}
	onCommand(options) {
		if ("debug" === options.command)
			this.#active = !!options.data;
	}
	replacer(key, value) {
		if (value instanceof ArrayBuffer) {
			const byteLength = value.byteLength;
			const bytes = new Uint8Array(value, 0, Math.min(byteLength, 32));
			return `ArrayBuffer:${byteLength} byte${(1 === byteLength) ? "" : "s"}:${bytes.toHex()}${byteLength > 32 ? "…" : ""}`;
		}

		if (ArrayBuffer.isView(value)) {
			const byteLength = value.byteLength;
			const bytes = new Uint8Array(value.buffer, value.byteOffset, Math.min(byteLength, 32));
			const name = (value instanceof Uint8Array) ? "Uint8Array" : ((value instanceof DataView) ? "DataView" : "TypedArray");
			return `${name}:${byteLength} byte${(1 === byteLength) ? "" : "s"}:${bytes.toHex()}${byteLength > 32 ? "…" : ""}`;
		}

		return value;
	}

	static type = "debug";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class CatchNode extends Node {
	onMessage(msg, done) {
		done();
		return msg;
	}

	static type = "catch";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class StatusNode extends Node {
	onMessage(msg, done) {
		done();
		return msg;
	}

	static type = "status";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class CompleteNode extends Node {
	onMessage(msg, done) {
		done();
		return msg;
	}

	static type = "complete";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class InjectNode extends Node {
	onStart(config) {
		super.onStart(config);

		Object.defineProperty(this, "trigger", {value: config.trigger});
		config.initialize?.call(this);
	}
	onCommand(options) {
		if ("inject" === options.command)
			this.trigger();
	}

	static type = "inject";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class FunctionNode extends Node {
	#func;
	#libs;
	#doDone;
	//@@ might cache env here

	constructor(id, flow, name) {
		super(id, flow, name);
		Object.defineProperties(this, {
			context: {value: new Context(id)}
		});
		Object.defineProperties(this.context, {
			global: {value: globalThis.globalContext},
			flow: {value: flow.context}
		});
	}
	onStart(config) {
		super.onStart(config);

		if (config.libs?.length) {
			this.#libs = [];
			for (let i = 0; i < config.libs.length; i++)
				this.#libs[i] = Modules.importNow(config.libs[i]);
			Object.freeze(this.#libs);
		}

		this.#func = config.func ?? nop;
		this.#doDone = config.doDone;

		const context = this.context;
		config.initialize?.(this, context, context.flow, context.global, this.#libs, {get: name => this.getSetting(name)});		// an exception disables the node (see start in nodered2mcu)

		const finalize = config.finalize;
		if (finalize) {		// On Stop. Only nodes with On Stop have onStop
			Object.defineProperty(this, "onStop", {value: () => {
				const context = this.context;
				const node = Object.create(this, {
					send: {value: () => this.error("Cannot send from close function")}		// as 10-function.js
				});
				finalize(node, context, context.flow, context.global, this.#libs, {get: name => this.getSetting(name)});
			}});
		}
	}
	onMessage(msg, done) {
		const context = this.context;
		const func = this.#func;
		const _msgid = msg._msgid;
		const node = Object.create(this, {
			done: {value: done},
			error: {value: (error, msg) => this.error(error, msg)},
			send: {value: msg => {
				this.send(msg, _msgid);
			}},
			status: {value: status => this.status(status)}
		});
		msg = func(msg, node, context, context.flow, context.global, this.#libs, {get: name => this.getSetting(name)});
		if (this.#doDone)
			done();
		if (msg)
			this.send(msg, _msgid);
	}
	send(msg, _msgid) {
		_msgid ??= generateId();
		if (Array.isArray(msg)) {
			for (let i = 0, length = msg.length; i < length; i++) {
				const output = msg[i];
				if (Array.isArray(output)) {
					for (let j = 0, length = output.length; j < length; j++)
						output[j]._msgid = _msgid;
				}
				else if (output)
					output._msgid = _msgid;
			}
		}
		else
			msg._msgid = _msgid;

		return super.send(msg);
	}

	static type = "function";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class ChangeNode extends Node {
	onStart(config) {
		super.onStart(config);

		Object.defineProperty(this, "onMessage", {value: config.onMessage});
	}
	change(current, fromValue, fromType, toValue, toBool) {		// as 15-change.js. Returns current when there is no match
		let fromRE;
		if (("msg" === fromType) || ("flow" === fromType) || ("global" === fromType)) {		// as getFromValueType: the type of the value
			if (("number" === typeof fromValue) || (fromValue instanceof Number))
				fromType = "num";
			else if ("boolean" === typeof fromValue)
				fromType = "bool";
			else if (fromValue instanceof RegExp)
				fromRE = fromValue;
			else if ("string" === typeof fromValue)
				fromRE = fromValue;		// replaced as text
			else
				throw new Error(`Invalid 'from' property: unsupported type: ${typeof fromValue}`);
			if (fromRE !== undefined)
				fromType = ("string" === typeof fromRE) ? "str" : "re";
		}
		else
			fromRE = fromValue;		// a RegExp, or text for the other types

		const type = typeof current;
		if ("string" === type) {
			if ((("num" === fromType) || ("bool" === fromType) || ("str" === fromType)) && (current === fromValue))		// exact match
				return toValue;
			let result;
			if (fromRE instanceof RegExp)
				result = current.replace(fromRE, toValue);
			else if (undefined === fromRE)
				result = current.replace(undefined, toValue);		// as 15-change.js: a number or boolean from msg, flow, or global has no RegExp
			else
				result = current.replaceAll(fromRE, toValue);
			if (toBool && (result === ("" + toValue)))		// a "true" or "false" result with a boolean target is boolean
				result = toValue;
			return result;
		}
		if ((fromType === "num") && (("number" === type) || (current instanceof Number))) {
			if (current == Number(fromValue))
				return toValue;
		}
		else if (("boolean" === type) && (fromType === "bool")) {
			if (current.toString() === fromValue)
				return toValue;
		}
		return current;
	}

	static type = "change";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class SwitchNode extends Node {
	#sequences;

	onStart(config) {
		super.onStart(config);

		if (config.onMessage)
			Object.defineProperty(this, "onMessage", {value: config.onMessage});
		else
			Object.defineProperty(this, "compare", {value: config.compare});
	}
	onMessage(msg) {
		const parts = msg.parts;
		if ((undefined === parts?.id) || (undefined === parts.index))
			return this.compare(msg);
		
		const sequences = this.#sequences ??= new Map;
		let sequence = sequences.get(parts.id);
		if (!sequence) {
			sequence = [];
			sequences.set(parts.id, sequence)
		}
		sequence.push(msg);
	
		if (undefined === sequence.count) {
			if (undefined === parts.count)
				return;

			sequence.count = parts.count;
		}
	
		if (sequence.count !== sequence.length)
			return;
	
		sequences.delete(parts.id)

		// initialize state for each output
		const outputCount = this.outputCount;
		const ids = [];
		const counts = []
		const onwards = []
		const indices = []
		for (let i = 0; i < outputCount; i++) {
			ids[i] = generateId();
			counts[i] = 0;
			indices[i] = 0;
		}

		// process each message
		for (let i = 0, length = sequence.length; i < length; i++) {
			const result = this.compare(sequence[i]);
			onwards[i] = result;
			for (let j = 0; j < result.length; j++) {
				if (result[j])
					counts[j] += 1;
			}
		}

		// send messages in order received
		for (let i = 0, length = sequence.length; i < length; i++) {
			let msg = sequence.shift();
			const result = onwards.shift();
			for (let j = 0, first = true; j < result.length; j++) {
				if (!result[j])
					continue;

				if (!first)
					msg = result[j] = RED.util.cloneMessage(msg);
				msg._msgid = generateId();
				msg.parts.id = ids[j];
				msg.parts.index = indices[j]++;
				msg.parts.count = counts[j];
				first = false;
			}
			this.send(result);
		}
	}
	isJSON(value) {		// adapted from 10-switch.js: Node-RED parses a Buffer as text; here any Uint8Array
		try {
			if (value instanceof Uint8Array)
				value = String.fromArrayBuffer(value.buffer, value.byteOffset, value.byteLength);
			JSON.parse(value);
			return true;
		}
		catch {
			return false;
		}
	}
	empty(value) {		// adapted from 10-switch.js
		const type = typeof value;
		if ((type === "string") || Array.isArray(value) || (value instanceof Uint8Array))
			return 0 === value.length;
		if ((type === "object") && value)
			return 0 === Object.keys(value).length;
		return false;
	}

	static type = "switch";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class RangeNode extends Node {
	onStart(config) {
		super.onStart(config);

		Object.defineProperty(this, "onMessage", {value: config.onMessage});
	}

	static type = "range";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class FilterNode extends Node {		// rbe.js, with configuration resolved by nodered2mcu
	#func;
	#gap;
	#pc;
	#g;
	#start;
	#inout;
	#septopics;
	#getProperty;
	#getTopic;
	#previous = Object.create(null);

	onStart(config) {
		super.onStart(config);

		this.#func = config.func;
		this.#gap = config.gap;
		this.#pc = config.pc;
		this.#g = config.g;
		this.#start = config.start;
		this.#inout = config.inout;
		this.#septopics = config.septopics;
		this.#getProperty = config.getProperty;
		this.#getTopic = config.getTopic;
	}
	onMessage(msg) {
		let topic;
		try {
			topic = this.#getTopic(msg);
		}
		catch {
			/* this space intentionally left blank */
			}
		if (msg.hasOwnProperty("reset")) {
			if (this.#septopics && topic && ("string" === typeof topic))
				delete this.#previous[msg.topic];		// as rbe.js: msg.topic, whatever the topic property
			else
				this.#previous = Object.create(null);
		}
		let value;
		try {
			value = this.#getProperty(msg);
		}
		catch {
			/* this space intentionally left blank */
		}
		if (undefined === value)
			return;		// ignore msg with no property

		const previous = this.#previous, func = this.#func;
		const t = (this.#septopics && topic) || "_no_topic";
		if (("rbe" === func) || ("rbei" === func)) {
			const doSend = ("rbei" !== func) || (t in previous);
			if ("object" === typeof value) {
				if (!deepEqual(value, previous[t], {strict: true})) {
					previous[t] = RED.util.cloneMessage(value);
					if (doSend)
						return msg;
				}
			}
			else if (value !== previous[t]) {
				previous[t] = value;
				if (doSend)
					return msg;
		}
			return;
		}

		const n = parseFloat(value);
		if (isNaN(n))
			return void this.warn("no number found in payload");
		if ((undefined === previous[t]) && (("narrowband" === func) || ("narrowbandEq" === func)))
			previous[t] = ("" === this.#start) ? n : this.#start;
		const gap = this.#pc ? (Math.abs(previous[t] * this.#g / 100) || 0) : this.#gap;
		if ((undefined === previous[t]) && ("narrowbandEq" === func))
			previous[t] = n;
		if (undefined === previous[t])
			previous[t] = n - gap - 1;
		const difference = Math.abs(n - previous[t]);
		let send = false;
		if (difference === gap)
			send = ("deadbandEq" === func) || ("narrowband" === func);
		else if (difference > gap)
			send = ("deadband" === func) || ("deadbandEq" === func);
		else if (difference < gap)
			send = ("narrowband" === func) || ("narrowbandEq" === func);
		if (send && ("out" === this.#inout))
			previous[t] = n;
		if ("in" === this.#inout)
			previous[t] = n;
		if (send)
		return msg;
	}

	static type = "rbe";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

function findLinkIn(caller, target, dynamic) {		// linkcallTargets.getTargetNode
	const node = RED.nodes.getNode(target);
	if (node instanceof LinkInNode)
		return node;

	if (target && dynamic) {
		let local, localCount = 0, any, count = 0;
		for (const flow of globalThis.flows.values()) {
			const isLocal = caller === flow.getNode(caller.id);
			for (const node of flow.nodes()) {
				if (!(node instanceof LinkInNode) || (node.name !== target))
					continue;
				any = node;
				count += 1;
				if (isLocal) {
					local = node;
					localCount += 1;
				}
			}
		}
		if (1 === localCount)
			return local;
		if (1 === count)
			return any;
		if (count > 1)
			throw new Error(`Multiple link-in nodes named '${target}' found`);
	}
	throw new Error(`target link-in node '${target || ""}' not found`);
}

let inflight;		// shared across LinkCallNode instances
class LinkCallNode extends Node {
	#link;
	#links;
	#timeout;

	onStart(config) {
		super.onStart(config);

		inflight ??= new Map;
		if ("dynamic" === config.linkType)
			this.#links = new Map;
		else
			this.#link = config.links?.[0];		// ID, until the first message finds the node
		this.#timeout = config.timeout;
	}
	onMessage(msg, done) {
		let link = this.#link;
		try {
			if (this.#links) {
				link = this.#links.get(msg.target);
				if (!link) {
					link = findLinkIn(this, msg.target, true);
					this.#links.set(msg.target, link);
				}
			}
			else if (!(link instanceof LinkInNode))
				this.#link = link = findLinkIn(this, link, false);
		}
		catch (e) {
			return void this.error(e, msg);
		}

		const id = generateId(); 	// Node-RED uses 14 byte ID here
		msg._linkSource ??= [];
		msg._linkSource.push({
			id,
			node: this.id
		});

		link.send(msg);

		const state = {
			done
		};
		inflight.set(id, state);

		if (this.#timeout) {
			state.timer = Timer.set(() => {
				const state = inflight.get(id);
				inflight.delete(id);
				msg._linkSource.length = 0;
				state.done("timeout");
			}, this.#timeout);
		}
	}

	static type = "link call";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class LinkInNode extends Node {
	onMessage(msg, done) {
		done();
		return msg;
	}

	static type = "link in";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class LinkOutNode extends Node {
	#links;

	onStart(config) {
		super.onStart(config);
		
		this.#links = config.links?.map(link => RED.nodes.getNode(link));
	}
	onMessage(msg, done) {
		const links = this.#links;
		if (links) {
			for (let i = 0, length = links.length; i < length; i++)
				links[i].send(msg);
		}
		else if (Array.isArray(msg._linkSource) && (msg._linkSource.length > 0)) {
			const _linkSource = msg._linkSource.pop();
			const state = inflight.get(_linkSource.id);
			inflight.delete(_linkSource.id);
			RED.nodes.getNode(_linkSource.node)?.send(msg);
			if (state) {
				state.done();
				Timer.clear(state.timer);
			}
			else
				this.warn("link error missingReturn");
		}
		else
			this.warn("link error missingReturn");
		done();
	}

	static type = "link out";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class JSONNode extends Node {
	#action;
	#property;
	#indent;

	onStart(config) {
		super.onStart(config);

		this.#action = config.action;
		this.#property = config.property;
		this.#indent = config.pretty ? 4 : 0;
	}
	onMessage(msg, done) {
		if (msg.schema)
			throw new Error("schema unimplemented")

		// as Node-RED's 70-JSON.js: no action converts in whichever direction applies
		let value = this.#property(msg);
		const type = typeof value;
		if (undefined === value)
			return msg;		// no property: pass the message on

		if (("string" === type) || (value instanceof Uint8Array)) {		// Node-RED requires a Buffer
			if ("str" === this.#action)
				return msg;
			if ("string" !== type)
				value = String.fromArrayBuffer(value.buffer, value.byteOffset, value.byteLength);
			value = JSON.parse(value);
		}
		else if (("object" === type) || ("boolean" === type) || ("number" === type)) {
			if ("obj" === this.#action)
				return msg;
			value = JSON.stringify(value, null, this.#indent);
		}
		else {
			this.warn("dropped: msg property is not a string, buffer, object, boolean, or number");
			done();
			return;
		}

		this.#property(msg, value);
		return msg;
	}

	static type = "json";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

const CompatibilityEvents = Object.freeze(["input" /*, "close" */]);
class CompatibiltyNode extends Node {
	#events;		// overloaded during constructor & onStart to hold module reference; module reference not needed after that
	#send;

	constructor(id, flow, name, module) {
		super(id, flow, name);
		this.#events = module;
	}
	onStart(config) {
		super.onStart(config);

		const module = this.#events;
		this.#events = {};
		module.call(this, {
			...config,
			name: this.name ?? ""
		});
	}
	onMessage(msg, done) {
		const input = this.#events.input;
		if (input) {
			for (let i = 0; i < input.length; i++)
				input[i].call(this, msg, this.#send, done);
		}
	}
	on(event, handler) {
		if (!CompatibilityEvents.includes(event))
			return this;

		this.#events[event] ??= [];
		this.#events[event].push(handler);

		if ("input" === event)
			this.#send ??= msg => {if (msg) return super.send(msg);};

		return this;
	}
	off(event, handler) {
		const events = this.#events[event];
		if (!events?.length)
			return this;

		const index = events.indexOf(handler);
		if (index >= 0)
			events.splice(index, 1);

		return this;
	}
	emit(event, msg) { 
		if ("input" !== event)
			throw new Error("unimplemented");

		const events = this.#events[event];
		if (!events)
			return false;

		for (let i = 0; i < events.length; i++)
			RED.mcu.enqueue(msg, this);

		return true;
	}
	send(msg) {		// Node-RED alllows calling send with null message
		if (msg)
			return super.send(msg);
	}

	static type = "Node-RED Compatibility";
}

// when Compatibility node moves to separate module, move process global there too
globalThis.process = class {
	static hrtime(prev) {
		const now = Date.now();
		let seconds = Math.floor(now / 1000);
		let nanoseconds = (now % 1000) * 1_000_000;
		if (!prev)
			return [seconds, nanoseconds];

		seconds -= prev[0];
		nanoseconds -= prev[1];
		if (nanoseconds < 0) {
			seconds--
			nanoseconds += 1_000_000_000;
		}
		return [seconds, nanoseconds];
	}
}

globalThis["<xsbug:script>"] = function(mystery, path, line, script) {
	const options = JSON.parse(script);
	const node = globalThis.flows?.get(options.flow)?.getNode(options.id);
	node?.onCommand(options);
}

function bufferEncoding(encoding) {
	if (("string" !== typeof encoding) || !encoding)
		return "utf8";
	encoding = encoding.toLowerCase(); 
	switch (encoding) {
		case "utf-8":
			return "utf8";
		case "utf8":
		case "hex":
		case "base64":
		case "base64url":
			return encoding;
	}
	throw new TypeError("Unknown encoding: " + encoding);
}

// placeholder for compatibility
class Buffer extends Uint8Array {
	indexOf(search, byteOffset) {
        return native("xs_buffer_prototype_indexOf").call(this, search, byteOffset);
    }
	lastIndexOf(search, byteOffset) {
        return native("xs_buffer_prototype_lastIndexOf").call(this, search, byteOffset);
    }

	static from(value, encodingOrOffset, length) {
		if ("string" === typeof value) {
			switch (bufferEncoding(encodingOrOffset)) {
				case "utf8":
					return new Buffer(ArrayBuffer.fromString(value));
				case "hex":		// Node.js stops at text that is not hex; this throws
					return new Buffer(Uint8Array.fromHex(value).buffer);
				case "base64":		// as Node.js, either alphabet for either encoding
				case "base64url":
					return new Buffer(Uint8Array.fromBase64(value, {alphabet: (value.includes("-") || value.includes("_")) ? "base64url" : "base64"}).buffer);
			}
		}
		if (value instanceof ArrayBuffer)
			return new Buffer(value, encodingOrOffset, length);		// shares the memory
		if (("Buffer" === value?.type) && Array.isArray(value.data))		// a Buffer that has been through JSON
			value = value.data;
		if (("object" !== typeof value) || (undefined === value?.length))
			throw new TypeError("The first argument must be of type string or an instance of Buffer, ArrayBuffer, or Array or an Array-like Object.");
		return super.from(value);		// Buffer, TypedArray, Array: copies
	}
	static isBuffer(value) {
		return value instanceof Buffer;
	}
	static concat(list, totalLength) {
		const length = list.length;
		if (undefined === totalLength) {
			totalLength = 0;
			for (let i = 0; i < length; i++)
				totalLength += list[i].length;
		}
		const result = new Buffer(totalLength);
		for (let i = 0, position = 0; i < length; i++) {
			let buffer = list[i];
			if (!ArrayBuffer.isView(buffer))
				buffer = new Uint8Array(buffer);

			if (buffer.byteLength > (totalLength - position))
				buffer = buffer.subarray(0, totalLength - position);

			result.set(buffer, position);
			position += buffer.length;
			if (position >= totalLength)
				break;
		}

		return result;
	}
	toString(encoding, start = 0, end = this.length) {
		encoding = bufferEncoding(encoding);
		const bytes = Uint8Array.prototype.subarray.call(this, Math.max(start, 0), Math.max(end, 0));
		switch (encoding) {
			case "utf8":
				return String.fromArrayBuffer(bytes.buffer, bytes.byteOffset, bytes.byteLength);
			case "hex":
				return bytes.toHex();
			case "base64":
				return bytes.toBase64();
			case "base64url":
				return bytes.toBase64({alphabet: "base64url", omitPadding: true});
		}
	}
	readUInt8(offset = 0) {
		if ((offset < 0) || (offset >= this.length))
			throw new RangeError;
		return this[offset];
	}
	readUInt16LE(offset = 0) {
		if ((offset < 0) || ((offset + 1) >= this.length))
			throw new RangeError;
		return this[offset] | (this[offset + 1] << 8);
	}

	static {
		this.prototype.slice = this.prototype.subarray; 
	}
}

globalThis.Buffer = Buffer;

globalThis.RED = RED;
globalThis.module = Object.freeze({
	set exports(module) {
		RED.addCompatibility(module);
	}
});
