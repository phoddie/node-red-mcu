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
	Loads test flows into the desktop Node-RED editor and exports them as the editor saves them, so the exported
	flows can be run (on desktop Node-RED with TESTS_DIR, and on Node-RED MCU Edition) to check flows as the editor writes them.

	node export.js --out <dir> [--edit] [suite ...]

	--out <dir>		where to write <suite>/flows.json (the suite's other files, such as flows_cred_mcu.json, are copied)
	--edit			also open each node's edit dialog and close it with Done, as a user editing every node would
	suite			the suites to export (default: every directory here with a flows.json)

	NODE_RED_JS=<path to red.js>	another Node-RED installation, to export as its editor saves
	CHROME=<path>					the browser to run the editor in, headless (default: Google Chrome on macOS)

	Node-RED runs in safe mode, so the flows load in the editor without running. Prints, for each suite,
	the node properties the editor added, removed, or changed.
*/

const fs = require("fs");
const os = require("os");
const path = require("path");
const {spawn} = require("child_process");
const WebSocket = require("ws");

const RED = process.env.NODE_RED_JS ? path.resolve(process.env.NODE_RED_JS) : require.resolve("node-red/red.js");
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const NODES_TEST = path.join(__dirname, "..", "nodes", "test");
const UI_PORT = Number(process.env.NODE_RED_PORT || 18870);

function suites(names) {
	const all = fs.readdirSync(__dirname).filter(name => fs.existsSync(path.join(__dirname, name, "flows.json")));
	for (const name of names) {
		if (!all.includes(name))
			throw new Error(`no suite "${name}" (have: ${all.join(", ")})`);
	}
	return names.length ? names : all;
}

function startNodeRED(name) {
	const userDir = fs.mkdtempSync(path.join(os.tmpdir(), `nrmcu-export-${name}-`));
	fs.copyFileSync(path.join(__dirname, name, "flows.json"), path.join(userDir, "flows.json"));
	fs.writeFileSync(path.join(userDir, "settings.js"), `module.exports = ${JSON.stringify({
		uiPort: UI_PORT,
		uiHost: "127.0.0.1",
		flowFile: "flows.json",
		credentialSecret: false,
		nodesDir: [NODES_TEST],
		contextStorage: {default: {module: "memory"}, file: {module: "localfilesystem"}},
		logging: {console: {level: "warn"}},
		editorTheme: {tours: false}
	}, null, "\t")};\n`);
	const child = spawn(process.execPath, [RED, "--safe", "--userDir", userDir], {cwd: userDir, stdio: ["ignore", "pipe", "pipe"]});
	let log = "";
	child.stdout.on("data", data => log += data);
	child.stderr.on("data", data => log += data);
	return {
		userDir,
		get log() { return log; },
		async ready() {
			for (let i = 0; i < 300; i++) {
				if (null !== child.exitCode)
					throw new Error(`Node-RED exited:\n${log}`);
				if (await fetch(`http://127.0.0.1:${UI_PORT}/flows`).then(response => response.ok).catch(() => false))
					return;
				await sleep(100);
			}
			throw new Error(`Node-RED did not start:\n${log}`);
		},
		close() {
			return new Promise(resolve => {
				const exited = () => {
					fs.rmSync(userDir, {recursive: true, force: true});
					resolve();
				};
				if ((null !== child.exitCode) || (null !== child.signalCode))
					return exited();
				child.once("exit", exited);
				child.kill();
			});
		}
	};
}

function sleep(ms) {
	return new Promise(resolve => setTimeout(resolve, ms));
}

async function startBrowser() {
	const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "nrmcu-export-chrome-"));
	const child = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dataDir}`, "--no-first-run",
		"--no-default-browser-check", "--window-size=1600,1000", "about:blank"], {stdio: ["ignore", "ignore", "pipe"]});
	const port = await new Promise((resolve, reject) => {
		let log = "";
		child.stderr.on("data", data => {
			log += data;
			const match = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(log);
			if (match)
				resolve(match[1]);
		});
		child.on("exit", () => reject(new Error(`browser exited:\n${log}`)));
	});
	const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(target => "page" === target.type);
	const ws = new WebSocket(page.webSocketDebuggerUrl);
	await new Promise((resolve, reject) => {
		ws.once("open", resolve);
		ws.once("error", reject);
	});
	let id = 0;
	const pending = new Map;
	ws.on("message", data => {
		const message = JSON.parse(data);
		const request = pending.get(message.id);
		if (request) {
			pending.delete(message.id);
			if (message.error)
				request.reject(new Error(message.error.message));
			else
				request.resolve(message.result);
		}
	});
	const send = (method, params = {}) => new Promise((resolve, reject) => {
		pending.set(++id, {resolve, reject});
		ws.send(JSON.stringify({id, method, params}));
	});
	return {
		async evaluate(expression) {
			const result = await send("Runtime.evaluate", {expression, awaitPromise: true, returnByValue: true});
			if (result.exceptionDetails)
				throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
			return result.result.value;
		},
		navigate(url) {
			return send("Page.navigate", {url});
		},
		close() {
			ws.close();
			return new Promise(resolve => {
				child.once("exit", () => {
					fs.rmSync(dataDir, {recursive: true, force: true});
					resolve();
				});
				child.kill();
			});
		}
	};
}

// runs in the editor page
async function exportFlows(edit) {
	const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
	const waitFor = async (test, what, ms = 15000) => {
		for (const end = Date.now() + ms; !test(); await sleep(50)) {
			if (Date.now() > end)
				throw new Error(`timed out waiting for ${what}`);
		}
	};
	const trays = () => $(".red-ui-tray").length;
	const editWith = async (open, ok, what) => {
		open();
		await waitFor(() => trays() && $(ok).is(":visible"), `edit dialog of ${what}`);
		for (let attempt = 1; ; attempt++) {		// a click while the dialog is still opening can be lost
			await sleep(150);
			$(ok).trigger("click");
			try {
				await waitFor(() => !trays(), `edit dialog of ${what} to close`, 3000);
				break;
			}
			catch (e) {
				if (5 === attempt)
					throw e;
			}
		}
		await sleep(50);
	};

	await waitFor(() => window.RED?.nodes?.version?.() && RED.nodes.getWorkspaceOrder().length, "flows to load", 60000);
	await sleep(1000);
	const edited = [];
	if (edit) {
		for (const id of RED.nodes.getWorkspaceOrder()) {
			const workspace = RED.nodes.workspace(id);
			RED.workspaces.show(id);
			await editWith(() => RED.editor.editFlow(workspace), "#node-dialog-ok", `flow ${id}`);
			edited.push(id);
		}
		const groups = [], nodes = [], configs = [];
		RED.nodes.eachNode(node => { nodes.push(node); });
		RED.nodes.eachConfig(node => { configs.push(node); });
		for (const id of RED.nodes.getWorkspaceOrder())
			groups.push(...RED.nodes.groups(id));
		for (const group of groups) {
			RED.workspaces.show(group.z);
			await editWith(() => RED.editor.editGroup(group), "#node-dialog-ok", `group ${group.id}`);
			edited.push(group.id);
		}
		for (const node of nodes) {
			RED.workspaces.show(node.z);
			await editWith(() => RED.editor.edit(node), "#node-dialog-ok", `${node.type} ${node.id}`);
			edited.push(node.id);
		}
		for (const node of configs) {
			if (node._def.exclusive || ("unknown" === node.type))
				continue;
			await editWith(() => RED.editor.editConfig("", node.type, node.id), "#node-config-dialog-ok", `${node.type} ${node.id}`);
			edited.push(node.id);
		}
	}
	return {edited: edited.length, flows: RED.nodes.createCompleteNodeSet({credentials: false})};
}

function describeChanges(before, after) {
	const lines = [];
	const original = new Map(before.map(node => [node.id, node]));
	const exported = new Map(after.map(node => [node.id, node]));
	for (const [id, node] of original) {
		if (!exported.has(id))
			lines.push(`  removed node ${node.type} ${id} "${node.name ?? ""}"`);
	}
	const changes = new Map;		// "type: property change" -> count
	for (const [id, node] of exported) {
		const old = original.get(id);
		if (!old) {
			lines.push(`  added node ${node.type} ${id}`);
			continue;
		}
		for (const key of new Set([...Object.keys(old), ...Object.keys(node)])) {
			if (("x" === key) || ("y" === key))
				continue;
			const was = JSON.stringify(old[key]), now = JSON.stringify(node[key]);
			if (was === now)
				continue;
			let change;
			if (undefined === was)
				change = `added ${key} = ${now}`;
			else if (undefined === now)
				change = `removed ${key} (was ${was})`;
			else
				change = `changed ${key}: ${was} -> ${now}`;
			if (change.length > 160)
				change = change.slice(0, 157) + "...";
			change = `${node.type}: ${change}`;
			changes.set(change, (changes.get(change) ?? 0) + 1);
		}
	}
	for (const [change, count] of changes)
		lines.push(`  ${change}${(count > 1) ? ` (${count} nodes)` : ""}`);
	return lines;
}

async function main() {
	const args = process.argv.slice(2);
	let out, edit = false;
	const names = [];
	for (let i = 0; i < args.length; i++) {
		if ("--out" === args[i])
			out = path.resolve(args[++i]);
		else if ("--edit" === args[i])
			edit = true;
		else
			names.push(args[i]);
	}
	if (!out)
		throw new Error("usage: node export.js --out <dir> [--edit] [suite ...]");

	const browser = await startBrowser();
	try {
		for (const name of suites(names)) {
			const nodeRED = startNodeRED(name);
			try {
				await nodeRED.ready();
				await browser.navigate(`http://127.0.0.1:${UI_PORT}/`);
				await sleep(500);
				const result = await browser.evaluate(`(${exportFlows})(${edit})`);
				const destination = path.join(out, name);
				fs.mkdirSync(destination, {recursive: true});
				for (const file of fs.readdirSync(path.join(__dirname, name))) {
					if ("flows.json" !== file)
						fs.cpSync(path.join(__dirname, name, file), path.join(destination, file), {recursive: true});
				}
				fs.writeFileSync(path.join(destination, "flows.json"), JSON.stringify(result.flows, null, "\t"));
				console.log(`== ${name}: ${result.flows.length} nodes${edit ? `, ${result.edited} edited` : ""}`);
				const before = JSON.parse(fs.readFileSync(path.join(__dirname, name, "flows.json")));
				for (const line of describeChanges(before, result.flows))
					console.log(line);
			}
			finally {
				await browser.navigate("about:blank");
				await nodeRED.close();
			}
		}
	}
	finally {
		await browser.close();
	}
}

main().catch(e => {
	console.error(e.message);
	process.exit(2);
});
