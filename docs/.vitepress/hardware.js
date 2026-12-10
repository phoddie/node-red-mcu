/*
	Builds the Sensors, Clocks, and Boards pages from the database used by
	the Sensor and Clock nodes in the Node-RED editor.
*/

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const databasePath = fileURLToPath(new URL('../../nodes/mcu/resources/database.json', import.meta.url))

const families = {
	esp32: 'ESP32',
	esp: 'ESP8266',
	gecko2: 'Gecko Series 2',
	nrf52: 'nRF52',
	pico: 'Raspberry Pi Pico'
}

const acronyms = new Set(['VOC'])

function load() {
	return JSON.parse(readFileSync(databasePath, 'utf8'))
}

// "AmbientLight" -> "Ambient Light", "VOCSensor" -> "VOC"
function humanize(name) {
	const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(' ')
	if ((words.length > 1) && ('Sensor' === words.at(-1)))
		words.pop()
	if ((words.length > 1) && ('Gas' === words.at(-1)))
		words.pop()
	return words.map((word, i) => (i && !acronyms.has(word)) ? word.toLowerCase() : word).join(' ')
}

// "embedded:sensor/Humidity-Temperature/SHT3x" -> ["Humidity", "Temperature"]
function measures(id) {
	return id.split('/')[1].split('-').map(humanize)
}

function anchor(model) {
	return model.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

function driver(path) {
	const parts = path.replace('$(MODDABLE)/', '').split('/')
	parts.pop()		// manifest.json
	return `[${parts.at(-1)}](https://github.com/Moddable-OpenSource/moddable/tree/public/${parts.join('/')})`
}

// "0x48,0x49,0x4A,0x4B" -> "0x48 to 0x4B"
function addresses(list) {
	const values = list.split(',').map(value => value.trim())
	const consecutive = values.every((value, i) => !i || (Number(value) === Number(values[i - 1]) + 1))
	if ((values.length > 3) && consecutive)
		return `${values[0]} to ${values.at(-1)}`
	return values.join(', ')
}

function connection(io) {
	const result = [], optional = []
	for (const [name, item] of Object.entries(io)) {
		switch (item.type) {
			case 'I2C':
			case 'SMBus':
				result.push(`I²C ${addresses(item.address)}`)
				break
			case 'Serial':
				result.push(`Serial, ${item.baud} baud`)
				break
			case 'Analog':
				result.push('Analog pin')
				break
			case 'PulseWidth':
				result.push('Pulse width pin')
				break
			case 'Digital':
				if (('sensor' === name) || ('clock' === name))
					result.push('Digital pin')
				else if (item.optional)
					optional.push(name)
				else
					result.push(`${name} pin`)
				break
			default:
				result.push(item.type)
				break
		}
	}
	if (optional.length)
		result.push(`Optional ${optional.join(', ')}`)
	return result.join('<br>')
}

// boards that have each sensor or clock built in
function builtIn(database, kind) {
	const result = {}
	for (const board of Object.values(database.platform)) {
		for (const id of Object.keys(board[kind] ?? {}))
			(result[id] ??= []).push(board.name)
	}
	return result
}

function sortByModel(entries) {
	return Object.entries(entries).sort((a, b) => a[1].model.localeCompare(b[1].model, 'en', { sensitivity: 'base' }))
}

function model(item) {
	return item.url ? `[${item.model}](${item.url})` : item.model
}

function note(source) {
	return `---\neditLink: false\npageClass: reference-tables\n---\n\n<!-- Generated from ${source} by docs/.vitepress/hardware.js. Do not edit. -->\n\n`
}

export function sensors() {
	const database = load()
	const boards = builtIn(database, 'sensor')
	const list = sortByModel(database.sensor)

	const byMeasure = {}
	for (const [id, item] of list) {
		for (const measure of measures(id))
			(byMeasure[measure] ??= []).push(item.model)
	}

	let md = note('nodes/mcu/resources/database.json')
	md += '# Sensors\n\n'
	md += `The [Sensor node](../nodes/sensors.md#sensor) has built-in support for these ${list.length} sensors. Select a sensor in the node's property sheet and the build includes its driver.\n\n`
	md += 'The Sensor node works with any driver that follows the [ECMA-419 Sensor Class Pattern](https://419.ecma-international.org/#sensor-class-pattern). The Moddable SDK guide [Implementing ECMA-419 Modules](https://moddable.com/guides/implement419/index) explains how to write one.\n\n'

	md += '## By Type\n\n'
	md += '| Type | Sensors |\n| :--- | :--- |\n'
	for (const measure of Object.keys(byMeasure).sort())
		md += `| ${measure} | ${byMeasure[measure].map(name => `[${name}](#${anchor(name)})`).join(', ')} |\n`

	md += '\n## All Sensors\n\n'
	md += 'A sensor model links to its ECMA-419 documentation, which describes the properties of its samples.\n\n'
	md += '| Sensor | Manufacturer | Type | Connection | Driver |\n| :--- | :--- | :--- | :--- | :--- |\n'
	for (const [id, item] of list)
		md += `| <a id="${anchor(item.model)}"></a>${model(item)} | ${item.manufacturer ?? ''} | ${measures(id).join(', ')} | ${connection(item.io)} | ${driver(item.driver)} |\n`

	md += '\nThe I²C addresses are those the sensor supports. The first is the default in the Sensor node.\n'

	md += '\n## Built In to Boards\n\n'
	md += 'These sensors are built in to [boards](./boards.md). The Sensor node knows how each is connected.\n\n'
	md += '| Sensor | Boards |\n| :--- | :--- |\n'
	const builtInOnly = Object.keys(boards).filter(id => !database.sensor[id]).map(id => [id, {model: id.split('/').at(-1)}])
	for (const [id, item] of [...list, ...builtInOnly].sort((a, b) => a[1].model.localeCompare(b[1].model, 'en', { sensitivity: 'base' }))) {
		if (!boards[id])
			continue
		const name = database.sensor[id] ? `[${item.model}](#${anchor(item.model)})` : item.model		// built in only: not in the All Sensors table
		md += `| ${name} | ${boards[id].join(', ')} |\n`
	}
	return md
}

export function clocks() {
	const database = load()
	const boards = builtIn(database, 'clock')
	const list = sortByModel(database.clock)

	let md = note('nodes/mcu/resources/database.json')
	md += '# Clocks\n\n'
	md += `The [Clock node](../nodes/clock.md) has built-in support for these ${list.length} real-time clocks. Select a clock in the node's property sheet and the build includes its driver.\n\n`
	md += 'The Clock node works with any driver that follows the [ECMA-419 Real-Time Clock Class Pattern](https://419.ecma-international.org/#real-time-clock-class-pattern).\n\n'
	md += '| Clock | Manufacturer | Connection | Driver |\n| :--- | :--- | :--- | :--- |\n'
	for (const [id, item] of list)
		md += `| <a id="${anchor(item.model)}"></a>${model(item)} | ${item.manufacturer ?? ''} | ${connection(item.io)} | ${driver(item.driver)} |\n`

	md += '\n## Built In to Boards\n\n'
	md += 'These clocks are built in to [boards](./boards.md). The Clock node knows how each is connected.\n\n'
	md += '| Clock | Boards |\n| :--- | :--- |\n'
	for (const [id, item] of list) {
		if (boards[id])
			md += `| [${item.model}](#${anchor(item.model)}) | ${boards[id].join(', ')} |\n`
	}
	return md
}

// the Moddable web site renders the SDK documentation better than GitHub
function site(url) {
	return url.replace(/^https:\/\/github\.com\/Moddable-OpenSource\/moddable\/blob\/public\/documentation\/(.*?)\.md(#.*)?$/, 'https://moddable.com/documentation/$1$2')
}

export function boards() {
	const database = load()

	const groups = {}
	for (const [platform, board] of Object.entries(database.platform))
		(groups[platform.split('/')[0]] ??= []).push([platform, board])

	const parts = (board, kind) => Object.keys(board[kind] ?? {}).map(id => {
		const name = id.split('/').at(-1)
		return (('sensor' === kind) && database.sensor[id]) ? `[${name}](./sensors.md#${anchor(name)})` : name
	}).join(', ')

	let md = note('nodes/mcu/resources/database.json')
	md += '# Boards\n\n'
	md += `These ${Object.keys(database.platform).length} boards have sensors or a real-time clock built in. The [Sensor](../nodes/sensors.md#sensor) and [Clock](../nodes/clock.md) nodes know how each is connected, so there are no pins to configure.\n\n`
	md += 'This is not the full list of boards that run Node-RED MCU Edition. See [Microcontrollers](./index.md) for that.\n\n'
	md += 'The platform is the value to give as the build target.\n\n'

	for (const family of Object.keys(families)) {
		const list = groups[family]
		if (!list)
			continue
		list.sort((a, b) => a[1].name.localeCompare(b[1].name, 'en', { sensitivity: 'base' }))
		md += `## ${families[family]}\n\n`
		md += '| Board | Platform | Sensors | Clock |\n| :--- | :--- | :--- | :--- |\n'
		for (const [platform, board] of list)
			md += `| [${board.name}](${site(board.url)}) | \`${platform}\` | ${parts(board, 'sensor')} | ${parts(board, 'clock')} |\n`
		md += '\n'
	}
	return md
}

// node .vitepress/hardware.js
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const pages = { sensors, clocks, boards }
	for (const [name, build] of Object.entries(pages))
		writeFileSync(fileURLToPath(new URL(`../hardware/${name}.md`, import.meta.url)), build())
}
