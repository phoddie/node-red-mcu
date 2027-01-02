/*
	Captures the node images in docs/images/nodes from the Node-RED editor.

	Each node is placed in a flow, labeled as it is in the palette, and saved on a transparent background.

	Setup
		- Node-RED running with the nodes below installed, in addition to the core nodes:
			@moddable-node-red/mcu (nodes/mcu), mcu_restart (nodes/restart), ota-update (nodes/ota-update), audioout (nodes/audioout),
			node-red-node-openweathermap, node-red-contrib-ds18b20-sensor, node-red-node-random, node-red-contrib-display-property,
			node-red-dashboard
		- Chrome
		- npm install --no-save puppeteer-core

	Usage
		node .vitepress/capture-nodes.mjs [editor URL] [output directory]

		The defaults are http://127.0.0.1:1880/ and docs/images/nodes.
		Nothing is deployed or saved in the editor.

	The output lists the width of each image. A page shows the image of a node below its heading:

		<img class="node" src="../images/nodes/split.png" width="112" alt="split node"/>
*/

import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const types = [
	// common
	'inject', 'debug', 'complete', 'catch', 'status', 'link in', 'link call', 'link out', 'comment',
	// function
	'function', 'switch', 'change', 'range', 'template', 'delay', 'trigger', 'rbe', 'exec',
	// network
	'mqtt in', 'mqtt out', 'http in', 'http response', 'http request', 'websocket in', 'websocket out',
	'tcp in', 'tcp out', 'tcp request', 'udp in', 'udp out', 'openweathermap',
	// parser
	'csv', 'html', 'json', 'xml', 'yaml',
	// sequence
	'split', 'join', 'sort', 'batch',
	// storage
	'file', 'file in', 'watch',
	// MCU
	'mcu_digital_in', 'mcu_digital_out', 'mcu_pwm_out', 'mcu_analog', 'mcu_pulse_width', 'mcu_pulse_count', 'mcu_i2c_in', 'mcu_i2c_out',
	'mcu_neopixels', 'mcu_clock', 'sensor', 'rpi-ds18b20', 'audioout', 'ota-update', 'mcu_restart',
	'mcu_serial_in', 'mcu_serial_out', 'mcu_serial_request', 'mcu_serial_control',
	// library
	'random', 'display property',
	// dashboard
	'ui_button', 'ui_dropdown', 'ui_switch', 'ui_slider', 'ui_numeric', 'ui_text_input', 'ui_colour_picker', 'ui_text', 'ui_gauge', 'ui_chart', 'ui_toast', 'ui_template'
]

const url = process.argv[2] ?? 'http://127.0.0.1:1880/'
const out = process.argv[3] ?? fileURLToPath(new URL('../images/nodes', import.meta.url))
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

fs.mkdirSync(out, { recursive: true })

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new' })
const page = await browser.newPage()
await page.setViewport({ width: 1400, height: 400 + types.length * 60, deviceScaleFactor: 2 })
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }])
await page.goto(url, { waitUntil: 'networkidle0' })
await page.waitForFunction(() => window.RED?.workspaces?.active?.(), { timeout: 30000 })
await new Promise(resolve => setTimeout(resolve, 1500))

const result = await page.evaluate(types => {
	const z = RED.workspaces.active()
	const missing = types.filter(type => !RED.nodes.getType(type))
	const labels = {}
	const nodes = types.filter(type => !missing.includes(type)).map((type, i) => {
		const palette = document.querySelector(`.red-ui-palette-node[data-palette-type="${type}"] .red-ui-palette-label`)
		const name = labels[type] = (palette?.textContent ?? type).replace(/\s+/g, ' ').replace(/ - /g, '-').trim()
		return { id: 'doc' + i.toString(16).padStart(13, '0'), type, z, name, x: 300, y: 60 + i * 60, wires: [] }
	})
	RED.nodes.import(nodes, { generateIds: false, addFlow: false })
	RED.view.redraw(true)
	return { ids: Object.fromEntries(nodes.map(node => [node.type, node.id])), missing, labels }
}, types)

// only the nodes: no grid, no "changed" or "error" badges, no page background, and no italics for the names
await page.addStyleTag({ content: `
	html, body, #red-ui-editor, #red-ui-main-container, #red-ui-workspace, #red-ui-workspace-chart, .red-ui-workspace-chart-event-layer { background: transparent !important; }
	.red-ui-workspace-chart-background, .red-ui-workspace-chart-grid, .red-ui-flow-node-changed, .red-ui-flow-node-error, .red-ui-flow-node-status-group, .red-ui-popover, .red-ui-notification { display: none !important; }
	.red-ui-flow-node-label, .red-ui-flow-node-label * { font-style: normal !important; }
` })
await page.evaluate(() => RED.view.redraw(true))
await new Promise(resolve => setTimeout(resolve, 800))

for (const type of types) {
	const id = result.ids[type]
	if (!id) continue
	const clip = await page.evaluate(id => {
		const r = document.getElementById(id).getBoundingClientRect()
		return { x: Math.floor(r.x) - 1, y: Math.floor(r.y) - 1, width: Math.ceil(r.width) + 2, height: Math.ceil(r.height) + 2 }
	}, id)
	const name = type.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
	await page.screenshot({ path: `${out}/${name}.png`, clip, omitBackground: true })
	console.log(`${name}.png  width="${clip.width}"  alt="${result.labels[type]} node"`)
}
if (result.missing.length)
	console.log(`\nnot installed, so not captured: ${result.missing.join(', ')}`)

await browser.close()
