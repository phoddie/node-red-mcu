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
	Runs the serial suites on desktop Node-RED (the reference) with node-red-node-serialport.

	npm run serial					every suite
	npm run serial -- serial-time	the named suites

	make-suites.py writes the suites for the two ends of a null-modem pty pair, which pty-bridge.py creates.
	Each suite runs in a new temporary Node-RED user directory, the tests and the responder in one Node-RED.
	On macOS, pty-poll.js is preloaded, as serialport does not see pseudo-terminals become readable there.
	Exits non-zero if any suite does not pass.
*/

const fs = require("fs");
const os = require("os");
const path = require("path");
const {spawn, execFileSync} = require("child_process");

const TESTS = path.join(__dirname, "..");
const RED = process.env.NODE_RED_JS ? path.resolve(process.env.NODE_RED_JS) : require.resolve("node-red/red.js");
const NODES_TEST = path.join(TESTS, "..", "nodes", "test");
const MODULES = path.join(TESTS, "node_modules");
const UI_PORT = Number(process.env.NODE_RED_PORT || 18871);
const TIMEOUT = 120_000;

function runSuite(suitesDir, name) {
	const userDir = fs.mkdtempSync(path.join(os.tmpdir(), `nrmcu-${name}-`));
	fs.copyFileSync(path.join(suitesDir, name, "flows.json"), path.join(userDir, "flows.json"));
	fs.writeFileSync(path.join(userDir, "settings.js"), `module.exports = ${JSON.stringify({
		uiPort: UI_PORT,
		uiHost: "127.0.0.1",
		flowFile: "flows.json",
		credentialSecret: false,
		nodesDir: [NODES_TEST],
		logging: {console: {level: "info"}},
		editorTheme: {tours: false}
	}, null, "\t")};\n`);

	const args = ("darwin" === process.platform) ? ["-r", path.join(__dirname, "pty-poll.js")] : [];
	return new Promise(resolve => {
		const child = spawn(process.execPath, [...args, RED, "--userDir", userDir], {cwd: userDir, env: {...process.env, SERIAL_MODULES: MODULES}});
		let log = "", done = false;
		const finish = summary => {
			if (done)
				return;
			done = true;
			clearTimeout(timer);
			setTimeout(() => {		// let any late outcome print
				const result = () => {
					const fails = log.split("\n").filter(line => /\] FAIL |\[error\] \[(flows|nodes)/.test(line)).map(line => line.replace(/^\d+ \w+ [\d:]+ - /, ""));
					fs.rmSync(userDir, {recursive: true, force: true});
					resolve({summary, fails});
				};
				if ((null !== child.exitCode) || (null !== child.signalCode))
					result();
				else {
					child.once("exit", result);		// so the next suite's Node-RED can listen on the port
					child.kill();
				}
			}, 500);
		};
		const timer = setTimeout(() => finish("TIMED OUT waiting for SUMMARY"), TIMEOUT);
		const collect = data => {
			log += data;
			const match = /SUMMARY: [^\n]*/.exec(log);
			if (match)
				finish(match[0]);
		};
		child.stdout.on("data", collect);
		child.stderr.on("data", collect);
		child.on("exit", () => finish("Node-RED exited before SUMMARY"));
	});
}

async function main() {
	const work = fs.mkdtempSync(path.join(os.tmpdir(), "nrmcu-serial-"));
	const ptyA = path.join(work, "pty-a"), ptyB = path.join(work, "pty-b"), suitesDir = path.join(work, "suites");
	execFileSync("python3", ["-I", path.join(__dirname, "make-suites.py"), suitesDir, "desktop", ptyA, ptyB], {stdio: ["ignore", "ignore", "inherit"]});

	const bridge = spawn("python3", ["-I", path.join(__dirname, "pty-bridge.py"), ptyA, ptyB], {stdio: ["ignore", "pipe", "inherit"]});
	await new Promise((resolve, reject) => {
		bridge.stdout.once("data", resolve);
		bridge.once("exit", () => reject(new Error("pty-bridge.py exited")));
	});

	const all = fs.readdirSync(suitesDir).filter(name => fs.existsSync(path.join(suitesDir, name, "flows.json"))).sort();
	const names = process.argv.slice(2);
	for (const name of names) {
		if (!all.includes(name))
			throw new Error(`no suite "${name}" (have: ${all.join(", ")})`);
	}

	let failed = false;
	try {
		for (const name of names.length ? names : all) {
			const {summary, fails} = await runSuite(suitesDir, name);
			console.log(`== ${name}: ${summary}`);
			for (const line of fails)
				console.log("   " + line);
			if (!/^SUMMARY: \d+ passed, 0 failed, 0 not run$/.test(summary))
				failed = true;
		}
	}
	finally {
		bridge.kill();
		fs.rmSync(work, {recursive: true, force: true});
	}
	process.exit(failed ? 1 : 0);
}

main().catch(e => {
	console.error(e.message);
	process.exit(2);
});
