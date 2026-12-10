# Generates the serial node test suites, for Node-RED MCU Edition (two boards) or desktop Node-RED (the reference).
#
#	python3 make-suites.py <out dir> uart|uart-pins|zephyr-uart|ble|ble-reverse
#		Node-RED MCU Edition: board A runs each <out dir>/<suite>/flows.json, board B runs <out dir>/serial-responder/flows.json.
#		uart			device.serial.default on both boards (on a Moddable Six, UART1 on GPIO 43 and 44)
#		uart-pins		the Pins option: UART1 transmitting on GPIO 4, receiving on GPIO 5 (PINS below), on both boards
#		zephyr-uart		board A on Zephyr, with the bus usart6 (on a Nucleo-F413ZH, D1 transmit, D0 receive); board B with the Pins option as uart-pins
#		ble				Bluetooth LE: A is the central, B the peripheral
#		ble-reverse		Bluetooth LE: A is the peripheral, B the central
#		For UART, connect each board's transmit pin to the other's receive pin.
#
#	python3 make-suites.py <out dir> desktop <pty a> <pty b>
#		desktop Node-RED with node-red-node-serialport: each <out dir>/<suite>/flows.json has the tests on <pty a>
#		and the responder on <pty b>, the two ends of a null-modem pty pair (pty-bridge.py). run-desktop.js does this.
#
# Suites: serial (requests, serial in/out, control) and one for each way of splitting input:
# serial-time, serial-interbyte, serial-count, serial-char (binary output, hex split character), serial-waitfor.
#
# The responder reads lines. Its replies:
#	echo X			X
#	upper X			X in upper case
#	delay N X		X, after N ms
#	send ms:hex ...	each chunk of bytes, after waiting ms (no line ending)
#	baud N			"ok", then changes its baud rate to N
#	sync N			"<synced N>," (a message however the tests split input)
#	(empty line)	nothing
#	anything else	"?" + the line
import json, sys, os

out_dir, variant = sys.argv[1], sys.argv[2]
desktop = "desktop" == variant
if desktop:
	pty_a, pty_b = sys.argv[3], sys.argv[4]

next_id = 0x7365720100000000
def nid():
	global next_id
	next_id += 1
	return format(next_id, "x")

MANIFEST_TEST = {"include": "$(NODEREDMCU)/nodes/test/manifest.json"}
MANIFESTS = {
	"uart": "$(NODEREDMCU)/nodes/mcu/serial/manifest_uart.json",
	"ble-peripheral": "$(NODEREDMCU)/nodes/mcu/serial/ble/manifest_peripheral.json",
	"ble-central": "$(NODEREDMCU)/nodes/mcu/serial/ble/manifest_central.json",
}
TYPES = {"in": "serial in", "out": "serial out", "request": "serial request", "control": "serial control"} if desktop else \
	{"in": "mcu_serial_in", "out": "mcu_serial_out", "request": "mcu_serial_request", "control": "mcu_serial_control"}

if desktop:
	transportA, nameA, transportB, nameB, settle = None, pty_a, None, pty_b, 100
elif variant in ("uart", "uart-pins", "zephyr-uart"):
	transportA, nameA, transportB, nameB, settle = "uart", "", "uart", "", 100
elif "ble" == variant:
	transportA, nameA, transportB, nameB, settle = "ble-central", "nrserial-b", "ble-peripheral", "nrserial-b", 8000
elif "ble-reverse" == variant:
	transportA, nameA, transportB, nameB, settle = "ble-peripheral", "nrserial-a", "ble-central", "nrserial-a", 8000
else:
	raise Exception("unknown variant " + variant)
PINS = {"receive": "5", "transmit": "4", "port": "1"}		# wires crossed: the same on both boards
OPTIONS = {		# UART options of board A and board B
	"uart": ({"bus": "default"}, {"bus": "default"}),
	"uart-pins": (PINS, PINS),
	"zephyr-uart": ({"bus": "usart6"}, PINS),
}
def port_name(options):
	return options.get("bus") or f'{options["receive"]}/{options["transmit"]}'
portName = pty_a if desktop else (port_name(OPTIONS[variant][0]) if variant in OPTIONS else nameA)

class Flow:
	def __init__(self, label, info=""):
		self.tab = {"id": nid(), "type": "tab", "label": label, "disabled": False, "info": info}
		self.nodes = []
		self.row = 0
		self.tests = []
	def node(self, col, n):
		n.update({"z": self.tab["id"], "x": 170 + 220 * col, "y": 40 + 60 * self.row})
		self.nodes.append(n)
		return n
	def function(self, col, name, func, outputs=1):
		return self.node(col, {"id": nid(), "type": "function", "name": name, "func": func, "outputs": outputs, "timeout": 0, "noerr": 0,
			"initialize": "", "finalize": "", "libs": [], "wires": [[] for i in range(outputs)]})
	def assert_(self, col, expected="expected", expectedType="msg"):
		return self.node(col, {"id": nid(), "type": "mcu_test_assert", "name": "", "property": "payload", "compare": "equal",
			"expected": expected, "expectedType": expectedType, "sequence": False, "count": 1, "moddable_manifest": MANIFEST_TEST, "wires": []})
	def test(self, name, props=None, expect="output", timeout=3000):
		self.row += 1
		t = self.node(0, {"id": nid(), "type": "mcu_test", "name": name, "expect": expect, "expectMCU": "", "timeout": timeout,
			"props": props or [], "moddable_manifest": MANIFEST_TEST, "wires": [[], []]})
		self.tests.append(t)
		return t
	def serial(self, kind, col, port, name=""):
		n = {"id": nid(), "type": TYPES[kind], "name": name, "serial": port["id"], "wires": [] if "out" == kind else [[]]}
		if not desktop:
			n["moddable_manifest"] = {"include": "$(NODEREDMCU)/nodes/mcu/serial/manifest.json"}
		return self.node(col, n)

def wire(a, b, output=0):
	a["wires"][output].append(b["id"])
	return b
def chain(*ns):
	for a, b in zip(ns, ns[1:]):
		wire(a, b)
	return ns[-1]
def prop(p, v, vt="str"):
	return {"p": p, "v": v, "vt": vt}

def serial_port(transport, name, label, board, **settings):
	config = {"serialbaud": "115200", "waitfor": "", "newline": "\\n", "bin": "false", "out": "char", "addchar": "\\n", "responsetimeout": 1000}
	config.update(settings)
	if desktop:
		return {"id": nid(), "type": "serial-port", "name": label, "serialport": name, "databits": 8, "parity": "none", "stopbits": 1,
			"dtr": "none", "rts": "none", "cts": "none", "dsr": "none", **config}
	return {"id": nid(), "type": "mcu_serial_port", "name": label, "transport": transport, "options": dict(OPTIONS[variant][board]) if variant in OPTIONS else {"bus": "default"}, "blename": name,
		**config, "moddable_manifest": {"include": MANIFESTS[transport]}}

# binary payloads become {bytes: hex}, the same on both platforms
HEX = 'const hex = value => ArrayBuffer.isView(value) ? {bytes: Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength), b => b.toString(16).padStart(2, "0")).join("")} : value;\n'

# ---------------------------------------------------------------- responder (board B)
def responder():
	f = Flow(f"serial responder ({variant})", "Replies to the serial node tests.")
	port = serial_port(transportB, nameB, "responder port", 1, addchar="")
	f.row += 1
	sin = f.serial("in", 0, port)
	respond = f.function(1, "respond",
		'let line = msg.payload.endsWith("\\n") ? msg.payload.slice(0, -1) : msg.payload;		// serial in includes the split character\n'
		'if (!line)\n\treturn null;		// a line ending sent to end whatever arrived while the boards reset\n'
		'for (const word of ["echo ", "upper ", "delay ", "send ", "baud ", "sync "]) {		// what arrived before a command while the other board reset or reopened its port\n'
		'\tconst at = line.indexOf(word);\n'
		'\tif (at > 0) {\n\t\tline = line.slice(at);\n\t\tbreak;\n\t}\n'
		'}\n'
		'const space = line.indexOf(" ");\n'
		'const command = (space < 0) ? line : line.slice(0, space), rest = (space < 0) ? "" : line.slice(space + 1);\n'
		'switch (command) {\n'
		'\tcase "echo":\n\t\treturn {payload: rest + "\\n"};\n'
		'\tcase "upper":\n\t\treturn {payload: rest.toUpperCase() + "\\n"};\n'
		'\tcase "delay": {\n'
		'\t\tconst s = rest.indexOf(" ");\n'
		'\t\tsetTimeout(() => node.send({payload: rest.slice(s + 1) + "\\n"}), Number(rest.slice(0, s)));\n'
		'\t\treturn null;\n'
		'\t\t}\n'
		'\tcase "send": {		// ms:hex ...\n'
		'\t\tconst chunks = rest.split(" ").map(chunk => {\n'
		'\t\t\tconst colon = chunk.indexOf(":"), hex = chunk.slice(colon + 1), bytes = [];\n'
		'\t\t\tfor (let i = 0; i < hex.length; i += 2)\n'
		'\t\t\t\tbytes.push(parseInt(hex.slice(i, i + 2), 16));\n'
		'\t\t\treturn {delay: Number(chunk.slice(0, colon)), bytes};\n'
		'\t\t});\n'
		'\t\tconst next = () => {\n'
		'\t\t\tconst chunk = chunks.shift();\n'
		'\t\t\tif (chunk)\n'
		'\t\t\t\tsetTimeout(() => {\n\t\t\t\t\tnode.send({payload: Buffer.from(chunk.bytes)});\n\t\t\t\t\tnext();\n\t\t\t\t}, chunk.delay);\n'
		'\t\t};\n'
		'\t\tnext();\n'
		'\t\treturn null;\n'
		'\t\t}\n'
		'\tcase "sync":		// a message however the tests split input: by line, ",", "<" to ">", time, or count\n\t\treturn {payload: "<synced " + rest + ">,\\n"};\n'
		'\tcase "baud":		// after the reply is sent\n'
		'\t\tsetTimeout(() => node.send([null, {payload: {serialbaud: Number(rest)}}]), 100);\n'
		'\t\treturn {payload: "ok\\n"};\n'
		'\tdefault:\n\t\treturn {payload: "?" + line + "\\n"};\n'
		'}\n', outputs=2)
	sout = f.serial("out", 2, port)
	chain(sin, respond, sout)
	f.row += 1
	control = f.serial("control", 2, port)
	wire(respond, control, 1)
	return [f.tab, port] + f.nodes

# ---------------------------------------------------------------- tests (board A)
def suite(name, settings, reset):
	f = Flow(f"{name} ({variant})", f"Tests of the serial nodes, {name}. The responder flow replies.")
	port = serial_port(transportA, nameA, "serial port", 0, **settings)
	start = f.node(0, {"id": nid(), "type": "inject", "name": "run tests", "props": [], "repeat": "", "crontab": "", "once": True, "onceDelay": "1",
		"topic": "", "payload": "", "payloadType": "str", "wires": [[]]})

	f.row += 1
	request = f.serial("request", 2, port, "request")
	pick = f.function(3, "pick response", HEX +
		'msg.payload = {payload: hex(msg.payload), status: msg.status, port: msg.port, request_payload: hex(msg.request_payload)};\n'
		'if (undefined === msg.payload.payload)\n\tdelete msg.payload.payload;\nreturn msg;\n')
	chain(request, pick, f.assert_(4))
	f.row += 1
	status = f.node(2, {"id": nid(), "type": "status", "name": "request status", "scope": [request["id"]], "wires": [[]]})
	chain(status, f.function(3, "remember connected", 'flow.set("connected", "node-red:common.status.connected" === msg.status.text);\nreturn null;\n'))

	f.row += 1
	sin = f.serial("in", 2, port, "serial in")
	# serial in receives everything; only what arrives with no msg._test goes to the test waiting for it: one message, or an array of count messages
	gate = f.function(3, "to waiting test", HEX +
		'const sync = flow.get("syncText");\n'
		'if ((undefined !== sync) && !msg._test) {		// syncing: collect what arrives as text, however input is split\n'
		'\tconst text = ArrayBuffer.isView(msg.payload) ? String.fromCharCode(...new Uint8Array(msg.payload.buffer, msg.payload.byteOffset, msg.payload.byteLength)) : String(msg.payload);\n'
		'\tflow.set("syncText", (sync + text).slice(-256));\n'
		'\treturn null;\n'
		'}\n'
		'const waiting = flow.get("waiting");\n'
		'if (!waiting || msg._test)\n\treturn null;\n'
		'if (undefined === waiting.count) {\n'
		'\tflow.set("waiting", undefined);\n'
		'\treturn {payload: {payload: hex(msg.payload), port: msg.port}, _test: waiting._test, expected: waiting.expected};\n'
		'}\n'
		'waiting.got.push(hex(msg.payload));\n'
		'if (waiting.got.length < waiting.count) {\n\tflow.set("waiting", waiting);\n\treturn null;\n}\n'
		'flow.set("waiting", undefined);\n'
		'return {payload: waiting.got, _test: waiting._test, expected: waiting.expected};\n')
	chain(sin, gate, f.assert_(4))

	f.row += 1
	sout = f.serial("out", 2, port, "serial out")
	f.row += 1
	control = f.serial("control", 2, port, "control")
	# control sends a new message: attribute it to the waiting test
	chain(control, f.function(3, "to control test",
		'const waiting = flow.get("waitingControl");\nflow.set("waitingControl", undefined);\nif (!waiting)\n\treturn null;\n'
		'return {payload: msg.payload, _test: waiting._test, expected: waiting.expected};\n'), f.assert_(4))
	f.row += 1
	catchall = f.node(2, {"id": nid(), "type": "catch", "name": "", "scope": None, "uncaught": False, "wires": [[]]})
	wire(catchall, f.node(3, {"id": nid(), "type": "mcu_test_error", "name": "", "match": "", "moddable_manifest": MANIFEST_TEST, "wires": []}))

	def ok(payload, request):
		return {"payload": payload, "status": "OK", "port": portName, "request_payload": request}
	def request_test(name, payload, expected, payloadType="str", extra=None, testTimeout=3000):
		props = [prop("payload", payload, payloadType), prop("expected", json.dumps(expected), "json")] + (extra or [])
		return chain(f.test(name, props, timeout=testTimeout), request)
	def remember_control():
		return f.function(1, "remember test", 'flow.set("waitingControl", {_test: msg._test, expected: msg.expected});\nreturn msg;\n')
	def in_test(name, command, expected):		# sends command, then collects len(expected) messages at serial in
		t = f.test(name, [prop("expected", json.dumps(expected), "json")])
		chain(t, f.function(1, "wait, then send", f'flow.set("waiting", {{_test: msg._test, expected: msg.expected, count: {len(expected)}, got: []}});\nreturn {{payload: {json.dumps(command)}}};\n'), sout)

	# wait for the connection (Bluetooth LE takes a while), then sync: send "sync n" until a "synced n" comes back.
	# Whatever arrived before, such as line noise as the boards start, is then behind, in both directions.
	t = f.test("connects", [], timeout=30000)
	wait = f.function(1, "connect and sync",
		'const started = Date.now();\n'
		'let n = 0, sent = 0;\n'
		'flow.set("syncText", "");\n'
		'const tick = () => {\n'
		'\tif ((Date.now() - started) > 25000) {\n\t\tflow.set("syncText", undefined);\n\t\treturn node.send([{...msg, payload: false}, null, null]);\n\t}\n'
		'\tif (flow.get("connected")) {\n'
		'\t\tconst text = flow.get("syncText");\n'
		'\t\tfor (let i = 1; i <= n; i++) {\n'
		'\t\t\tif (!text.includes("synced " + i + ">"))\n\t\t\t\tcontinue;\n'
		'\t\t\tsetTimeout(() => flow.set("syncText", undefined), 1000);\t\t// after the replies to the later syncs\n'
		+ ('\t\t\tsetTimeout(() => node.send([null, null, {payload: {enabled: false}}]), 1000);\t\t// reopen the port, so input starts empty however it is split\n'
		   '\t\t\tsetTimeout(() => node.send([null, null, {payload: {enabled: true}}]), 1100);\n'
		   f'\t\t\treturn void setTimeout(() => node.send([{{...msg, payload: true}}, null, null]), {1200 + settle});\n' if reset else
		   '\t\t\treturn void setTimeout(() => node.send([{...msg, payload: true}, null, null]), 1000);\n') +
		'\t\t}\n'
		'\t\tif ((Date.now() - sent) >= 250) {\n'
		'\t\t\tsent = Date.now();\n'
		'\t\t\tnode.send([null, {payload: "sync " + ++n}, null]);\n'
		'\t\t}\n'
		'\t}\n'
		'\tsetTimeout(tick, 50);\n'
		'};\n'
		'tick();\nreturn null;\n', outputs=3)
	chain(t, wait, f.assert_(2, "true", "bool"))
	wire(wait, sout, 1)
	wire(wait, control, 2)

	if "serial" == name:
		request_test("request: echo", "echo hello", ok("hello\n", "echo hello"))
		request_test("request: upper case", "upper Node-RED", ok("NODE-RED\n", "upper Node-RED"))
		request_test("request: UTF-8", "echo héllo ✓", ok("héllo ✓\n", "echo héllo ✓"))
		request_test("request: unknown command", "nonsense", ok("?nonsense\n", "nonsense"))
		request_test("request: object payload is sent as JSON", '{"a":1}', ok('?{"a":1}\n', {"a": 1}), "json")

		# binary payload: the request is sent as bytes, the addchar appended
		t = f.test("request: binary payload", [prop("expected", json.dumps(ok("AB\n", {"bytes": "6563686f204142"})), "json")])
		chain(t, f.function(1, "binary request", 'msg.payload = Buffer.from([0x65, 0x63, 0x68, 0x6F, 0x20, 0x41, 0x42]);\nreturn msg;\n'), request)

		long_text = "".join(chr(0x41 + (i % 26)) for i in range(900))
		t = f.test("request: 900 byte reply", [prop("payload", "echo " + long_text), prop("expected", json.dumps({"length": 901, "same": True}), "json")])
		long_request = f.serial("request", 2, port, "request (long)")
		chain(t, long_request, f.function(3, "check long reply", 'msg.payload = {length: msg.payload.length, same: msg.payload === (msg.request_payload.slice(5) + "\\n")};\nreturn msg;\n'), f.assert_(4))

		# requests are queued: each reply goes to its own request, in order
		t = f.test("request: three queued requests reply in order", [prop("expected", '["1\\n","2\\n","3\\n"]', "json")])
		queued_request = f.serial("request", 2, port, "request (queued)")
		chain(t, f.function(1, "send three", 'for (const n of ["1", "2", "3"])\n\tnode.send({...msg, payload: "delay 50 " + n});\nreturn null;\n'), queued_request,
			f.function(3, "collect three", 'const replies = flow.get("replies") ?? [];\nreplies.push(msg.payload);\nflow.set("replies", replies);\nif (replies.length < 3)\n\treturn null;\nflow.set("replies", undefined);\nmsg.payload = replies;\nreturn msg;\n'),
			f.assert_(4))

		# serial in: an unsolicited line
		t = f.test("in: an unsolicited line", [prop("expected", json.dumps({"payload": "tick\n", "port": portName}), "json")])
		chain(t, f.function(1, "wait, then send", 'flow.set("waiting", {_test: msg._test, expected: msg.expected});\nreturn {payload: "delay 100 tick"};\n'), sout)

		# timeout: the reply comes after the request times out, and arrives at serial in
		request_test("request: timeout", "delay 800 late", {"status": "ERR_TIMEOUT", "port": portName, "request_payload": "delay 800 late"}, extra=[prop("timeout", "300", "num")])
		t = f.test("in: the late reply arrives at serial in", [prop("expected", json.dumps({"payload": "late\n", "port": portName}), "json")])
		chain(t, f.function(1, "wait for late reply", 'flow.set("waiting", {_test: msg._test, expected: msg.expected});\nreturn null;\n'))

		# control
		CONFIG = {"serialport": portName, "serialbaud": 115200, "databits": 8, "parity": "none", "stopbits": 1, "dtr": "none", "rts": "none", "cts": "none", "dsr": "none"}
		t = f.test("control: query the configuration", [prop("payload", "{}", "json"), prop("expected", json.dumps({**CONFIG, "enabled": True}), "json")])
		chain(t, remember_control(), control)
		t = f.test("control: disable", [prop("payload", '{"enabled":false}', "json"), prop("expected", json.dumps({**CONFIG, "enabled": False}), "json")])
		chain(t, remember_control(), control)
		wire(f.test("out: writing while disabled does nothing", [prop("payload", "echo x")], expect="nothing", timeout=500), sout)
		t = f.test("control: enable", [prop("payload", '{"enabled":true}', "json"), prop("expected", json.dumps({**CONFIG, "enabled": True}), "json")])
		chain(t, remember_control(), control)
		t = f.test("request: works after enable", [prop("payload", "echo again"), prop("expected", json.dumps(ok("again\n", "echo again")), "json")], timeout=settle + 5000)
		chain(t, f.function(1, "settle", f'setTimeout(() => node.send(msg), {settle});\nreturn null;\n'), request)

		# baud rate: the responder changes after replying, then the tests change
		t = f.test("control: change the baud rate", [prop("payload", "baud 57600"), prop("expected", json.dumps({**CONFIG, "serialbaud": 57600, "enabled": True}), "json")])
		baud_request = f.serial("request", 2, port, "request (baud)")
		chain(t, remember_control(), baud_request, f.function(3, "change baud", 'return {payload: {serialbaud: 57600}};\n'), control)
		t = f.test("request: works at the new baud rate", [prop("payload", "echo fast"), prop("expected", json.dumps(ok("fast\n", "echo fast")), "json")], timeout=settle + 5000)
		chain(t, f.function(1, "settle", f'setTimeout(() => node.send(msg), {300 + settle});\nreturn null;\n'), request)
		# back to 115200, as the responder stays at its baud rate for the next suite
		t = f.test("control: restore the baud rate", [prop("payload", "baud 115200"), prop("expected", json.dumps({**CONFIG, "enabled": True}), "json")])
		restore_request = f.serial("request", 2, port, "request (restore baud)")
		chain(t, remember_control(), restore_request, f.function(3, "restore baud", 'return {payload: {serialbaud: 115200}};\n'), control)
		t = f.test("request: works at the original baud rate", [prop("payload", "echo slow"), prop("expected", json.dumps(ok("slow\n", "echo slow")), "json")], timeout=settle + 5000)
		chain(t, f.function(1, "settle", f'setTimeout(() => node.send(msg), {300 + settle});\nreturn null;\n'), request)

	elif "serial-time" == name:		# a message is what arrives in the 200 ms after its first byte
		in_test("in: bytes within the time join one message", "send 0:616263 50:646566 300:676869", ["abcdef", "ghi"])
		request_test("request: the reply is what arrives within the time", "send 0:6f 50:6b", ok("ok", "send 0:6f 50:6b"))
	elif "serial-interbyte" == name:		# a message ends after 100 ms of silence
		in_test("in: bytes until a silence join one message", "send 0:616263 50:646566 50:676869 300:6a6b6c", ["abcdefghi", "jkl"])
		request_test("request: the reply is what arrives before a silence", "send 0:6f 50:6b", ok("ok", "send 0:6f 50:6b"))
	elif "serial-count" == name:		# 4 bytes each
		in_test("in: every 4 bytes are a message", "send 0:6162636465666768696a", ["abcd", "efgh"])
		in_test("in: the remainder starts the next message", "send 0:6b6c", ["ijkl"])
		request_test("request: msg.count sets the count", "send 0:6d6e6f", ok("mno", "send 0:6d6e6f"), extra=[prop("count", "3", "num")])		# smaller than the configured count: Node-RED allocates the input buffer at the configured count
	elif "serial-char" == name:		# split after "," given in hex, binary output
		in_test("in: binary messages split after the character", "send 0:612c622c63", [{"bytes": "612c"}, {"bytes": "622c"}])
		in_test("in: the remainder starts the next message", "send 0:2c", [{"bytes": "632c"}])
		request_test("request: binary reply", "send 0:782c", ok({"bytes": "782c"}, "send 0:782c"))
	elif "serial-waitfor" == name:		# messages start at "<" and end at ">"
		in_test("in: bytes before the start character are dropped", "send 0:78783c61623e79793c63643e", ["<ab>", "<cd>"])
		in_test("in: a message across chunks", "send 0:7a3c65 50:663e", ["<ef>"])

	f.row += 1
	summary = f.node(0, {"id": nid(), "type": "mcu_test_summary", "name": "", "exit": False, "moddable_manifest": MANIFEST_TEST, "wires": [[]]})
	wire(start, f.tests[0])
	for a, b in zip(f.tests, f.tests[1:] + [summary]):
		a["wires"][1] = [b["id"]]
	return [f.tab, port] + f.nodes, len(f.tests)

SUITES = {
	"serial": ({}, False),
	"serial-time": ({"out": "time", "newline": "200"}, True),
	"serial-interbyte": ({"out": "interbyte", "newline": "100"}, True),
	"serial-count": ({"out": "count", "newline": "4"}, True),
	"serial-char": ({"newline": "0x2c", "bin": "bin"}, True),
	"serial-waitfor": ({"waitfor": "<", "newline": ">"}, True),
}
responder_flows = responder()
for name, (settings, reset) in SUITES.items():
	flows, count = suite(name, settings, reset)
	if desktop:
		flows = flows + responder_flows
	os.makedirs(os.path.join(out_dir, name), exist_ok=True)
	json.dump(flows, open(os.path.join(out_dir, name, "flows.json"), "w"), indent="\t")
	print(f"{name}: {count} tests")
if not desktop:
	os.makedirs(os.path.join(out_dir, "serial-responder"), exist_ok=True)
	json.dump(responder_flows, open(os.path.join(out_dir, "serial-responder", "flows.json"), "w"), indent="\t")
