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
	Test nodes: a test is a chain of messages, not a schedule.

	test			sends msg {test, _test, ...props} to the nodes under test, waits for one outcome (or its timeout),
					then sends on its "next" output to start the following test
	assert			compares a msg property to an expected value and reports to the test named by msg._test
	expect error	wired from a Catch node; reports the error to the test named by msg._test
	test summary	at the end of the chain; prints results and one NR_TEST JSON line
*/

import {Node} from "nodered";
import Timer from "timer";

const tests = [];				// every test node, in flow order
const unattributed = [];		// outcomes that arrived without msg._test

function getProperty(msg, property) {
	if (property.startsWith("msg."))
		property = property.slice(4);
	let value = msg;
	for (const part of property.split(".")) {
		if ((undefined === value) || (null === value))
			return;
		value = value[part];
	}
	return value;
}

function setProperty(msg, property, value) {
	if (property.startsWith("msg."))
		property = property.slice(4);
	const parts = property.split(".");
	let target = msg;
	for (let i = 0; i < parts.length - 1; i++)
		target = target[parts[i]] ??= {};
	target[parts[parts.length - 1]] = value;
}

function evaluate(node, value, type, msg) {		// subset of Node-RED's evaluateNodeProperty, matching nodered2mcu's resolveValue
	switch (type) {
		case "str":
			return value ?? "";
		case "num":
			return ("" === value) ? 0 : parseFloat(value);
		case "bool":
			return "true" === value;
		case "json":
			return JSON.parse(value);
		case "bin":
			return Uint8Array.from(value ? JSON.parse(value) : []);
		case "date":
			return Date.now();
		case "msg":
			return getProperty(msg, value);
		case "env":
			if (value.indexOf("${") < 0)
				return node.getSetting(value);
			for (let result = "", position = 0, start; true; ) {		// ${NAME} substitutions, as Node-RED
				start = value.indexOf("${", position);
				const end = (start < 0) ? -1 : value.indexOf("}", start + 2);
				if (end < 0)
					return result + value.slice(position);
				const name = value.slice(start + 2, end);
				result += value.slice(position, start) + (name ? (node.getSetting(name) ?? "") : "${}");
				position = end + 1;
			}
		default:
			throw new Error(`unsupported type "${type}"`);
	}
}

function normalize(value) {		// binary compares (and prints) as {bytes: hex}
	if (value instanceof ArrayBuffer)
		value = new Uint8Array(value);
	if (ArrayBuffer.isView(value))
		return {bytes: new Uint8Array(value.buffer, value.byteOffset, value.byteLength).toHex()};
	if (Array.isArray(value))
		return value.map(normalize);
	return value;
}

function equal(a, b) {		// structural and strict: same on both runtimes, ignores prototypes (Node-RED function nodes create objects in another realm)
	if (a === b)
		return true;
	if ((null === a) || (null === b) || ("object" !== typeof a) || ("object" !== typeof b))
		return Number.isNaN(a) && Number.isNaN(b);
	if (Array.isArray(a) !== Array.isArray(b))
		return false;
	const keys = Object.keys(a);
	if (keys.length !== Object.keys(b).length)
		return false;
	return keys.every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

function isBinary(value) {
	return (value instanceof ArrayBuffer) || ArrayBuffer.isView(value);
}

function show(value) {		// JSON, but undefined (including in arrays and objects) shows as undefined rather than null or omitted
	const mark = "\u0001undefined\u0001";
	let s = (undefined === value) ? "undefined" : JSON.stringify(value, (key, v) => (undefined === v) ? mark : v);
	s = s.replaceAll(JSON.stringify(mark), "undefined");
	return (s.length > 80) ? (s.slice(0, 80) + "…") : s;
}

function findTest(msg) {
	const test = msg._test ? RED.nodes.getNode(msg._test) : undefined;
	return (test instanceof TestNode) ? test : undefined;
}

class TestNode extends Node {
	#props;
	#timeout;
	#expect;
	#timer;
	#running = false;
	result;

	onStart(config) {
		super.onStart(config);

		this.#props = config.props ?? [];
		this.#timeout = Number(config.timeout) || 5000;
		this.#expect = config.expectMCU || config.expect || "output";		// expectMCU: a deliberate divergence from Node-RED
		tests.push(this);
	}
	get testName() {
		return this.name ?? this.id;
	}
	get running() {
		return this.#running;
	}
	onMessage(msg, done) {
		Timer.clear(this.#timer);
		this.result = undefined;
		this.#running = true;

		const m = {test: this.testName, _test: this.id};
		try {
			for (const {p, v, vt} of this.#props)
				setProperty(m, p, evaluate(this, v, vt, msg));
		}
		catch (e) {
			done();
			return void this.report(false, `props: ${e}`);
		}

		this.status({fill: "yellow", shape: "ring", text: "running"});
		this.#timer = Timer.set(() => {
			this.#timer = undefined;
			if ("nothing" === this.#expect)
				this.report(true);
			else
				this.report(false, `timed out after ${this.#timeout} ms`);
		}, this.#timeout);

		done();
		this.send([m, null]);
	}
	outcome(kind, pass, detail) {		// kind is "output" (from assert) or "error" (from expect error)
		if (kind === this.#expect)
			this.report(pass, detail);
		else if ("error" === kind)
			this.report(false, `unexpected error: ${detail}`);
		else
			this.report(false, ("nothing" === this.#expect) ? "expected no output" : "expected an error, got output");
	}
	report(pass, detail) {
		if (!this.#running) {		// outcome after the test completed (extra output, or output after an "expect nothing" timeout)
			if (this.result?.pass) {
				this.result = {pass: false, detail: `after completing: ${pass ? "unexpected extra outcome" : detail}`};
				this.log();
			}
			return;
		}

		this.#running = false;
		Timer.clear(this.#timer);
		this.#timer = undefined;
		this.result = {pass, detail};
		this.log();
		this.send([null, {payload: {test: this.testName, pass, detail}}]);
	}
	log() {
		const {pass, detail} = this.result;
		trace(`${pass ? "PASS" : "FAIL"} ${this.testName}${detail ? ": " + detail : ""}\n`);
		this.status(pass ? {fill: "green", shape: "dot", text: "pass"} : {fill: "red", shape: "ring", text: detail ?? "fail"});
	}

	static type = "mcu_test";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class AssertNode extends Node {
	#property;
	#expected;
	#expectedType;
	#compare;
	#sequence;
	#parts;
	#count;
	#collected;

	onStart(config) {
		super.onStart(config);

		this.#property = config.property || "payload";
		this.#expected = config.expected;
		this.#expectedType = config.expectedType || "str";
		this.#compare = config.compare || "equal";
		this.#sequence = config.sequence;
		this.#count = Number(config.count) || 1;
	}
	onMessage(msg, done) {
		done();

		const test = findTest(msg);
		if (!test)
			return void unattributed.push(`assert ${this.name ?? this.id}: message without msg._test`);
		if (!test.running)		// test already completed: an extra message fails it now, rather than starting a collection that never completes
			return void test.outcome("output", true);

		let actual = getProperty(msg, this.#property);
		if (this.#sequence) {
			const parts = msg.parts;
			if (!parts)
				return void test.outcome("output", false, "expected a sequence (msg.parts)");

			let collected = this.#parts;
			if (collected?.id !== parts.id)
				collected = this.#parts = {id: parts.id, items: []};
			collected.items.push(actual);
			if (collected.items.length > 1000)
				return void test.outcome("output", false, "runaway sequence: more than 1000 parts");
			if ((undefined === parts.count) || ((parts.index + 1) !== parts.count))
				return;		// wait for the rest of the sequence

			this.#parts = undefined;
			const items = collected.items;
			if (items.every(isBinary)) {
				actual = new Uint8Array(items.reduce((total, item) => total + item.byteLength, 0));
				let offset = 0;
				for (const item of items) {
					actual.set(new Uint8Array(ArrayBuffer.isView(item) ? item.buffer : item, item.byteOffset ?? 0, item.byteLength), offset);
					offset += item.byteLength;
				}
			}
			else
				actual = items;
		}
		else if (this.#count > 1) {		// collect several messages (in arrival order) for this test
			let collected = this.#collected;
			if (collected?.test !== msg._test)
				collected = this.#collected = {test: msg._test, items: []};
			collected.items.push(actual);
			if (collected.items.length < this.#count)
				return;
			this.#collected = undefined;
			actual = collected.items;
		}

		if ("any" === this.#compare)
			return void test.outcome("output", true);

		let expected, pass;
		try {
			expected = evaluate(this, this.#expected, this.#expectedType, msg);
			actual = normalize(actual);
			expected = normalize(expected);
			pass = equal(actual, expected);
		}
		catch (e) {
			return void test.outcome("output", false, `assert: ${e}`);
		}

		test.outcome("output", pass, pass ? undefined : `expected ${show(expected)}, got ${show(actual)}`);
	}

	static type = "mcu_test_assert";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class ExpectErrorNode extends Node {
	#match;

	onStart(config) {
		super.onStart(config);

		this.#match = config.match;
	}
	onMessage(msg, done) {
		done();

		const message = msg.error?.message ?? String(msg.error);
		const test = findTest(msg);
		if (!test)
			return void unattributed.push(`error without msg._test: ${message}`);

		const match = this.#match || msg.expectError;		// msg.expectError lets one test require text when the node is shared
		const pass = !match || message.includes(match);
		test.outcome("error", pass, pass ? message : `error "${message}" does not contain "${match}"`);
	}

	static type = "mcu_test_error";
	static {
		RED.nodes.registerType(this.type, this);
	}
}

class SummaryNode extends Node {
	#exit;

	onStart(config) {
		super.onStart(config);

		this.#exit = config.exit;
	}
	onMessage(msg, done) {
		done();

		const results = tests.map(test => ({test: test.testName, ...test.result}));
		const passed = results.filter(r => true === r.pass).length;
		const failed = results.filter(r => false === r.pass).map(r => r.test);
		const notRun = results.filter(r => undefined === r.pass).map(r => r.test);

		let text = `SUMMARY: ${passed} passed, ${failed.length} failed, ${notRun.length} not run`;
		if (failed.length)
			text += `\n  failed: ${failed.join(", ")}`;
		if (notRun.length)
			text += `\n  not run: ${notRun.join(", ")}`;
		if (unattributed.length)
			text += `\n  unattributed (missing msg._test): ${unattributed.length}\n    ${unattributed.join("\n    ")}`;
		const banner = "=".repeat(60);
		trace(`${banner}\n${text}\n${banner}\n`);

		const summary = {passed, failed: failed.length, notRun: notRun.length, unattributed: unattributed.length, results};
		trace.left?.(JSON.stringify(summary), "NR_TEST");
		this.status((failed.length || notRun.length || unattributed.length) ? {fill: "red", shape: "ring", text: "fail"} : {fill: "green", shape: "dot", text: `${passed} passed`});

		if (this.#exit)
			Timer.set(() => device.system?.exit?.());

		return {payload: summary};
	}

	static type = "mcu_test_summary";
	static {
		RED.nodes.registerType(this.type, this);
	}
}
