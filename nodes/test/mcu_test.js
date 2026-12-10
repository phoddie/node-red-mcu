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

// Desktop Node-RED implementation of the test nodes, so the same test flows run on Node-RED (the reference) and Node-RED MCU Edition.

module.exports = function(RED) {
	const tests = [];				// every test node, in flow order
	const unattributed = [];

	function normalize(value) {
		if (value instanceof ArrayBuffer)
			value = new Uint8Array(value);
		if (ArrayBuffer.isView(value))
			return {bytes: Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString("hex")};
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
		return test?.outcome ? test : undefined;
	}

	function TestNode(config) {
		RED.nodes.createNode(this, config);
		const node = this;
		const props = config.props ?? [];
		const timeout = Number(config.timeout) || 5000;
		const expect = config.expect || "output";		// config.expectMCU applies only on Node-RED MCU Edition
		let timer, running = false;
		node.testName = config.name || node.id;
		Object.defineProperty(node, "running", {get: () => running});
		tests.push(node);
		node.on("close", () => {
			clearTimeout(timer);
			tests.splice(tests.indexOf(node), 1);
		});

		node.on("input", (msg, send, done) => {
			clearTimeout(timer);
			node.result = undefined;
			running = true;

			const m = {test: node.testName, _test: node.id};
			try {
				for (const {p, v, vt} of props)
					RED.util.setMessageProperty(m, p, RED.util.evaluateNodeProperty(v, vt, node, msg), true);
			}
			catch (e) {
				done();
				return void node.report(false, `props: ${e}`);
			}

			node.status({fill: "yellow", shape: "ring", text: "running"});
			timer = setTimeout(() => {
				timer = undefined;
				if ("nothing" === expect)
					node.report(true);
				else
					node.report(false, `timed out after ${timeout} ms`);
			}, timeout);

			send([m, null]);
			done();
		});

		node.outcome = function(kind, pass, detail) {
			if (kind === expect)
				node.report(pass, detail);
			else if ("error" === kind)
				node.report(false, `unexpected error: ${detail}`);
			else
				node.report(false, ("nothing" === expect) ? "expected no output" : "expected an error, got output");
		};
		node.report = function(pass, detail) {
			if (!running) {
				if (node.result?.pass) {
					node.result = {pass: false, detail: `after completing: ${pass ? "unexpected extra outcome" : detail}`};
					log();
				}
				return;
			}
			running = false;
			clearTimeout(timer);
			timer = undefined;
			node.result = {pass, detail};
			log();
			node.send([null, {payload: {test: node.testName, pass, detail}}]);
		};
		function log() {
			const {pass, detail} = node.result;
			const text = `${pass ? "PASS" : "FAIL"} ${node.testName}${detail ? ": " + detail : ""}`;
			if (pass)
				node.log(text);
			else
				node.warn(text);
			node.status(pass ? {fill: "green", shape: "dot", text: "pass"} : {fill: "red", shape: "ring", text: detail ?? "fail"});
		}
	}
	RED.nodes.registerType("mcu_test", TestNode);

	function AssertNode(config) {
		RED.nodes.createNode(this, config);
		const node = this;
		const property = config.property || "payload";
		const compare = config.compare || "equal";
		const count = Number(config.count) || 1;
		let collected, several;

		node.on("input", (msg, send, done) => {
			done();

			const test = findTest(msg);
			if (!test)
				return void unattributed.push(`assert ${config.name || node.id}: message without msg._test`);
			if (!test.running)		// test already completed: an extra message fails it now, rather than starting a collection that never completes
				return void test.outcome("output", true);

			let actual = RED.util.getMessageProperty(msg, property);
			if (config.sequence) {
				const parts = msg.parts;
				if (!parts)
					return void test.outcome("output", false, "expected a sequence (msg.parts)");
				if (collected?.id !== parts.id)
					collected = {id: parts.id, items: []};
				collected.items.push(actual);
				if (collected.items.length > 1000)
					return void test.outcome("output", false, "runaway sequence: more than 1000 parts");
				if ((undefined === parts.count) || ((parts.index + 1) !== parts.count))
					return;

				const items = collected.items;
				collected = undefined;
				actual = items.every(isBinary) ? Buffer.concat(items.map(item => Buffer.from(ArrayBuffer.isView(item) ? item.buffer : item, item.byteOffset ?? 0, item.byteLength))) : items;
			}
			else if (count > 1) {		// collect several messages (in arrival order) for this test
				if (several?.test !== msg._test)
					several = {test: msg._test, items: []};
				several.items.push(actual);
				if (several.items.length < count)
					return;
				actual = several.items;
				several = undefined;
			}

			if ("any" === compare)
				return void test.outcome("output", true);

			let expected, pass;
			try {
				expected = RED.util.evaluateNodeProperty(config.expected, config.expectedType || "str", node, msg);
				actual = normalize(actual);
				expected = normalize(expected);
				pass = equal(actual, expected);
			}
			catch (e) {
				return void test.outcome("output", false, `assert: ${e}`);
			}
			test.outcome("output", pass, pass ? undefined : `expected ${show(expected)}, got ${show(actual)}`);
		});
	}
	RED.nodes.registerType("mcu_test_assert", AssertNode);

	function ExpectErrorNode(config) {
		RED.nodes.createNode(this, config);
		const node = this;

		node.on("input", (msg, send, done) => {
			done();
			const message = msg.error?.message ?? String(msg.error);
			const test = findTest(msg);
			if (!test)
				return void unattributed.push(`error without msg._test: ${message}`);
			const match = config.match || msg.expectError;		// msg.expectError lets one test require text when the node is shared
			const pass = !match || message.includes(match);
			test.outcome("error", pass, pass ? message : `error "${message}" does not contain "${match}"`);
		});
	}
	RED.nodes.registerType("mcu_test_error", ExpectErrorNode);

	function SummaryNode(config) {
		RED.nodes.createNode(this, config);
		const node = this;

		node.on("input", (msg, send, done) => {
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
			node.warn(text);

			const summary = {passed, failed: failed.length, notRun: notRun.length, unattributed: unattributed.length, results};
			node.status((failed.length || notRun.length || unattributed.length) ? {fill: "red", shape: "ring", text: "fail"} : {fill: "green", shape: "dot", text: `${passed} passed`});
			send({payload: summary});
			done();
		});
	}
	RED.nodes.registerType("mcu_test_summary", SummaryNode);
};
