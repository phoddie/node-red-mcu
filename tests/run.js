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
	Runs test flows on desktop Node-RED (the reference), with the test server running.

	npm test						every suite (each directory here with a flows.json)
	npm test -- files http			the named suites
	npm run server					only the test server, for running the flows on Node-RED MCU Edition

	NODE_RED_JS=<path to red.js> npm test	another Node-RED installation (for example, a newer version)
	TESTS_DIR=<dir> npm test				the suites in another directory (for example, as export.js wrote them)

	Each suite runs in a new temporary Node-RED user directory. The flows' flows_cred_mcu.json, if present,
	becomes the credentials (unencrypted) for desktop Node-RED. Exits non-zero if any suite does not pass.
*/

const fs = require("fs");
const os = require("os");
const path = require("path");
const {spawn} = require("child_process");
const server = require("./server/server.js");

const RED = process.env.NODE_RED_JS ? path.resolve(process.env.NODE_RED_JS) : require.resolve("node-red/red.js");
const NODES_TEST = path.join(__dirname, "..", "nodes", "test");
const UI_PORT = Number(process.env.NODE_RED_PORT || 18870);
const NAMED_ONLY = ["mcu", "mcu-feather", "weather", "udp-multicast"];		// run only when named: mcu and mcu-feather run only on Node-RED MCU Edition; weather needs internet access and an OpenWeatherMap API key; udp-multicast needs local network access to send to the multicast group
const TESTS_DIR = process.env.TESTS_DIR ? path.resolve(process.env.TESTS_DIR) : __dirname;
const TIMEOUT = 300_000;

function suites(names) {
	const all = fs.readdirSync(TESTS_DIR).filter(name => fs.existsSync(path.join(TESTS_DIR, name, "flows.json")));
	if (!names.length)
		return all.filter(name => !NAMED_ONLY.includes(name));
	for (const name of names) {
		if (!all.includes(name))
			throw new Error(`no suite "${name}" (have: ${all.join(", ")})`);
		if (fs.existsSync(path.join(TESTS_DIR, name, "flows_cred_mcu.example.json")) && !fs.existsSync(path.join(TESTS_DIR, name, "flows_cred_mcu.json")))
			throw new Error(`suite "${name}" needs credentials: copy ${name}/flows_cred_mcu.example.json to ${name}/flows_cred_mcu.json and fill it in`);
	}
	return names;
}

function runSuite(name) {
	const userDir = fs.mkdtempSync(path.join(os.tmpdir(), `nrmcu-${name}-`));
	fs.copyFileSync(path.join(TESTS_DIR, name, "flows.json"), path.join(userDir, "flows.json"));
	const credentials = path.join(TESTS_DIR, name, "flows_cred_mcu.json");
	if (fs.existsSync(credentials))
		fs.writeFileSync(path.join(userDir, "flows_cred.json"), JSON.stringify(JSON.parse(fs.readFileSync(credentials)).credentials));
	fs.writeFileSync(path.join(userDir, "settings.js"), `module.exports = ${JSON.stringify({
		uiPort: UI_PORT,
		uiHost: "127.0.0.1",
		flowFile: "flows.json",
		credentialSecret: false,
		nodesDir: [NODES_TEST],
		contextStorage: {default: {module: "memory"}, file: {module: "localfilesystem"}},
		logging: {console: {level: "info"}},
		editorTheme: {tours: false}
	}, null, "\t")};\n`);

	return new Promise(resolve => {
		const child = spawn(process.execPath, [RED, "--userDir", userDir], {cwd: userDir});
		let log = "", summary, done = false;
		const finish = reason => {
			if (done)
				return;
			done = true;
			clearTimeout(timer);
			setTimeout(() => {		// let any late outcome print
				const result = () => {
					const fails = log.split("\n").filter(line => /\] FAIL |\[error\] \[(flows|nodes)/.test(line)).map(line => line.replace(/^\d+ \w+ [\d:]+ - /, ""));
					resolve({name, summary: summary ?? reason, fails, userDir});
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
			const match = /SUMMARY: [^\n]*(\n  [^\n]*)*/.exec(log);
			if (match) {
				summary = match[0];
				finish();
			}
		};
		child.stdout.on("data", collect);
		child.stderr.on("data", collect);
		child.on("exit", () => finish("Node-RED exited before SUMMARY"));
	});
}

async function main() {
	const names = suites(process.argv.slice(2));
	// Ports already in use are skipped: for example "npm run server" for an MCU run, maybe an older version without some services.
	// Use what is already there if it is the test server.
	const testServer = await server.start();
	const skipped = Object.keys(testServer.skipped);
	if (skipped.length) {
		if ("http" in testServer.skipped) {
			const text = await fetch(`http://localhost:${testServer.ports.http}/text`).then(response => response.text()).catch(() => undefined);
			if ("hello" !== text) {
				await testServer.close();
				throw new Error(`port ${testServer.ports.http} is in use, and not by the test server`);
			}
			const status = await fetch(`http://localhost:${testServer.ports.http}/ws/describe`).then(response => response.status).catch(() => undefined);
			if (426 !== status) {
				await testServer.close();
				throw new Error(`the test server already running is out of date (no WebSocket support): restart it`);
			}
		}
		console.log(`using the test server already running for: ${skipped.join(", ")}`);
	}
	let failed = false;
	try {
		for (const name of names) {
			const result = await runSuite(name);
			console.log(`== ${name}: ${result.summary}`);
			for (const line of result.fails)
				console.log("   " + line);
			if (!/^SUMMARY: \d+ passed, 0 failed, 0 not run$/.test(result.summary.split("\n")[0]) || result.summary.includes("unattributed"))
				failed = true;
			fs.rmSync(result.userDir, {recursive: true, force: true});
		}
	}
	finally {
		await testServer.close();
	}
	process.exit(failed ? 1 : 0);
}

main().catch(e => {
	console.error(e.message);
	process.exit(2);
});
