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
import Mustache from "mustache";

function contextValue(context, name) {		// as 80-template.js parseContext: flow.key, flow[store].key, and a path within the value
	let store;
	if ("[" === name[0]) {
		const end = name.indexOf("].");
		if (end < 0)
			return;
		store = name.slice(1, end);
		name = name.slice(end + 2);
	}
	else if ("." === name[0])
		name = name.slice(1);
	else
		return;
	let end = 0;
	while ((end < name.length) && ("." !== name[end]) && ("[" !== name[end]))
		end++;
	let value = context.get(name.slice(0, end), store);
	while (end < name.length) {		// as the context get of Node-RED: .name, [index], ["name"]
		let key;
		if ("." === name[end]) {
			let next = end + 1;
			while ((next < name.length) && ("." !== name[next]) && ("[" !== name[next]))
				next++;
			key = name.slice(end + 1, next);
			end = next;
		}
		else {
			const close = name.indexOf("]", end);
			if (close < 0)
				return;
			key = name.slice(end + 1, close);
			if (('"' === key[0]) || ("'" === key[0]))
				key = key.slice(1, -1);
			end = close + 1;
		}
		value = value[key];
	}
	return value;
}

class Context extends Mustache.Context {		// NodeContext of 80-template.js
	#node;
	#escape;
	constructor(view, node, escape, parent) {
		super(view, parent);
		this.#node = node;
		this.#escape = escape;
	}
	push(view) {		// as 80-template.js: sections keep env, flow, and global, without escaping
		return new Context(view, this.#node, false, this);
	}
	lookup(name) {
		const result = super.lookup(name);
		if (undefined !== result) {
			if (this.#escape && ("string" === typeof result))
				return result.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t").replace(/\r/g, "\\r").replace(/\f/g, "\\f").replace(/[\b]/g, "\\b");
			return result;
		}

		if (name.startsWith("env."))
			return this.#node.getSetting(name.slice(4));
		if (name.startsWith("flow"))
			return contextValue(this.#node.flow, name.slice(4));
		if (name.startsWith("global"))
			return contextValue(globalContext, name.slice(6));
	}
}

class Template extends Node {
	#template;
	#syntax;
	#output;

	onStart(config) {
		super.onStart(config);

		Mustache.templateCache = undefined;
		this.#template = config.template;
		this.#syntax = config.syntax;
		this.#output = config.output;
	}
	onMessage(msg, done) {
		const template = this.#template ?? msg.template;
		let result = template;
		if ("mustache" === this.#syntax)
			result = Mustache.render(template, new Context(msg, this, "json" === this.#output));
		if ("json" === this.#output)
			result = JSON.parse(result);
		msg.payload = result;
		done();
		return msg; 
	}

	static type = "template";
	static {
		RED.nodes.registerType(this.type, this);
	}
}
