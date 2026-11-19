/**
 * Copyright JS Foundation and other contributors, http://js.foundation
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 **/

/*
	The RFC 4180 mode of the CSV node, from Node-RED 5.0.9: core/parsers/lib/csv/index.js and the RFC 4180 branch of
	core/parsers/70-CSV.js. Modified to work with nodered2mcu:
	- nodered2mcu sets the node's type to "csv-rfc" when its spec is "rfc" and resolves its configuration
	- the regular expressions are replaced by equivalent string operations
	- the error classes define name, as assigning it fails once the module is preloaded
*/

// #region lib/csv/index.js

/**
 * Parses a CSV string into an array of arrays or an array of objects.
 *
 * NOTES:
 * * Deviations from the RFC4180 spec (for the sake of user fiendliness, system implementations and flexibility), this parser will:
 *   *  accept any separator character, not just `,`
 *   *  accept any quote character, not just `"`
 *   *  parse `\r`, `\n` or `\r\n` as line endings (RRFC4180 2.1 states lines are separated by CRLF)
 * * Only single character `quote` is supported
 *   * `quote` is `"` by default
 *   * Any cell that contains a `quote` or `separator` will be quoted
 *   * Any `quote` characters inside a cell will be escaped as per RFC 4180 2.6
 * * Only single character `separator` is supported
 * * Only `array` and `object` output styles are supported
 *   * `array` output style is an array of arrays [[],[],[]]
 *   * `object` output style is an array of objects [{},{},{}]
 * * Only `headers` or `dataHasHeaderRow` are supported, not both
 * @param {string} csvIn - the CSV string to parse
 * @param {CSVParseOptions} parseOptions - options
 * @throws {Error}
 */
function parse(csvIn, parseOptions) {
	/* Normalise options */
	parseOptions = parseOptions || {};
	const separator = parseOptions.separator ?? ',';
	const quote = parseOptions.quote ?? '"';
	const headersOnly = parseOptions.headersOnly ?? false;
	const headers = Array.isArray(parseOptions.headers) ? parseOptions.headers : []
	const dataHasHeaderRow = parseOptions.dataHasHeaderRow ?? true;
	const outputHeader = parseOptions.outputHeader ?? true;
	const parseNumeric = parseOptions.parseNumeric ?? false;
	const includeNullValues = parseOptions.includeNullValues ?? false;
	const includeEmptyStrings = parseOptions.includeEmptyStrings ?? true;
	const outputStyle = ['array', 'object'].includes(parseOptions.outputStyle) ? parseOptions.outputStyle : 'object'; // 'array [[],[],[]]' or 'object [{},{},{}]
	const strict = parseOptions.strict ?? false

	/* Local variables */
	const cursorMax = csvIn.length;
	const ouputArrays = outputStyle === 'array';
	const headersSupplied = headers.length > 0
	const cellBuilder = []
	let rowBuilder = []
	let cursor = typeof parseOptions.cursor === 'number' ? parseOptions.cursor : 0;
	let newCell = true, inQuote = false, closed = false, output = [];

	/* inline helper functions */
	const finaliseCell = () => {
		let cell = cellBuilder.join('')
		cellBuilder.length = 0
		// push the cell:
		// NOTE: if cell is empty but newCell==true, then this cell had zero chars - push `null`
		//       otherwise push empty string
		return rowBuilder.push(cell || (newCell ? null : ''))
	}
	const finaliseRow = () => {
		if (cellBuilder.length) {
			finaliseCell()
		}
		if (rowBuilder.length) {
			output.push(rowBuilder)
			rowBuilder = []
		}
	}

	/* Main parsing loop */
	while (cursor < cursorMax) {
		const char = csvIn[cursor]
		if (inQuote) {
			if (char === quote && csvIn[cursor + 1] === quote) {
				cellBuilder.push(quote)
				cursor += 2;
				newCell = false;
				closed = false;
			} else if (char === quote) {
				inQuote = false;
				cursor += 1;
				newCell = false;
				closed = true;
			} else {
				cellBuilder.push(char)
				newCell = false;
				closed = false;
				cursor++;
			}
		} else {
			if (char === separator) {
				finaliseCell()
				cursor += 1;
				newCell = true;
				closed = false;
			} else if (char === quote) {
				if (newCell) {
					inQuote = true;
					cursor += 1;
					newCell = false;
					closed = false;
				}
				else if (strict) {
					throw new UnquotedQuoteError(cursor)
				} else {
					// not strict, keep 1 quote if the next char is not a cell/record separator
					cursor++
					if (csvIn[cursor] && csvIn[cursor] !== '\n' && csvIn[cursor] !== '\r' && csvIn[cursor] !== separator) {
						cellBuilder.push(char)
						if (csvIn[cursor] === quote) {
							cursor++ // skip the next quote
						}
					}
				}
			} else {
				if (char === '\n' || char === '\r') {
					finaliseRow()
					if (csvIn[cursor + 1] === '\n') {
						cursor += 2;
					} else {
						cursor++
					}
					newCell = true;
					closed = false;
					if (headersOnly) {
						break
					}
				} else {
					if (closed) {
						if (strict) {
							throw new DataAfterCloseError(cursor)
						} else {
							cursor--; // move back to grab the previously discarded char
							closed = false
						}
					} else {
						cellBuilder.push(char)
						newCell = false;
						cursor++;
					}
				}
			}
		}
	}
	if (strict && inQuote) {
		throw new ParseError(`Missing quote, unclosed cell`, cursor)
	}
	// finalise the last cell/row
	finaliseRow()
	let firstRowIsHeader = false
	// if no headers supplied, generate them
	if (output.length >= 1) {
		if (headersSupplied) {
			// headers already supplied
		} else if (dataHasHeaderRow) {
			// take the first row as the headers
			headers.push(...output[0])
			firstRowIsHeader = true
		} else {
			// generate headers col1, col2, col3, etc
			for (let i = 0; i < output[0].length; i++) {
				headers.push("col" + (i + 1))
			}
		}
	}

	const finalResult = {
		/** @type {String[]} headers as an array of string */
		headers: headers,
		/** @type {String} headers as a comma-separated string */
		header: null,
		/** @type {Any[]} Result Data (may include header row: check `firstRowIsHeader` flag) */
		data: [],
		/** @type {Boolean|undefined} flag to indicate if the first row is a header row (only applies when `outputStyle` is 'array') */
		firstRowIsHeader: undefined,
		/** @type {'array'|'object'} flag to indicate the output style */
		outputStyle: outputStyle,
		/** @type {Number} The current cursor position */
		cursor: cursor,
	}

	const quotedHeaders = []
	for (let i = 0; i < headers.length; i++) {
		if (!headers[i]) {
			continue
		}
		quotedHeaders.push(quoteCell(headers[i], { quote, separator: ',' }))
	}
	finalResult.header = quotedHeaders.join(',') // always quote headers and join with comma

	// output is an array of arrays [[],[],[]]
	if (ouputArrays || headersOnly) {
		if (!firstRowIsHeader && !headersOnly && outputHeader && headers.length > 0) {
			if (output.length > 0) {
				output.unshift(headers)
			} else {
				output = [headers]
			}
			firstRowIsHeader = true
		}
		if (headersOnly) {
			delete finalResult.firstRowIsHeader
			return finalResult
		}
		finalResult.firstRowIsHeader = firstRowIsHeader
		finalResult.data = (firstRowIsHeader && !outputHeader) ? output.slice(1) : output
		return finalResult
	}

	// output is an array of objects [{},{},{}]
	const outputObjects = []
	let i = firstRowIsHeader ? 1 : 0
	for (; i < output.length; i++) {
		const rowObject = {}
		let isEmpty = true
		for (let j = 0; j < headers.length; j++) {
			if (!headers[j]) {
				continue
			}
			let v = output[i][j] === undefined ? null : output[i][j]
			if (v === null && !includeNullValues) {
				continue
			} else if (v === "" && !includeEmptyStrings) {
				continue
			} else if (parseNumeric === true && v && !skipNumberConversion(v)) {
				const vTemp = +v
				const isNumber = !isNaN(vTemp)
				if(isNumber) {
					v = vTemp
				}
			}
			rowObject[headers[j]] = v
			isEmpty = false
		}
		// determine if this row is empty
		if (!isEmpty) {
			outputObjects.push(rowObject)
		}
	}
	finalResult.data = outputObjects
	delete finalResult.firstRowIsHeader
	return finalResult
}

// Node-RED: /^ *(\+|-0\d|0\d)/ - a value that +cast would convert, but that is not written as a number (leading "+" or zero)
function skipNumberConversion(v) {
	let i = 0;
	while (" " === v[i])
		i++;
	if ("+" === v[i])
		return true;
	if ("-" === v[i])
		i++;
	return ("0" === v[i]) && (v[i + 1] >= "0") && (v[i + 1] <= "9");
}

/**
 * Quotes a cell in a CSV string if necessary. Addiionally, any double quotes inside the cell will be escaped as per RFC 4180 2.6 (https://datatracker.ietf.org/doc/html/rfc4180#section-2).
 * @param {string} cell - the string to quote
 * @param {*} options - options
 * @param {string} [options.quote='"'] - the quote character
 * @param {string} [options.separator=','] - the separator character
 * @param {string[]} [options.quoteables] - an array of characters that, when encountered, will trigger the application of outer quotes
 * @returns
 */
function quoteCell(cell, { quote = '"', separator = ",", quoteables } = {
		quote: '"',
		separator: ",",
		quoteables: [quote, separator, '\r', '\n']
	}) {
	quoteables = quoteables || [quote, separator, '\r', '\n'];

	let doubleUp = false;
	if (cell.indexOf(quote) !== -1) { // add double quotes if any quotes
		doubleUp = true;
	}
	const quoteChar = quoteables.some(q => cell.includes(q)) ? quote : '';
	return quoteChar + (doubleUp ? cell.replaceAll('"', '""') : cell) + quoteChar;
}

// #region Custom Error Classes
function setName(error, name) {		// this.name = name: preloading freezes Error.prototype, so an assignment would fail on its read-only name
	Object.defineProperty(error, "name", {value: name, writable: true, enumerable: true, configurable: true});
}

class ParseError extends Error {
	/**
	 * @param {string} message - the error message
	 * @param {number} cursor - the cursor index where the error occurred
	 */
	constructor(message, cursor) {
		super(message)
		setName(this, 'ParseError')
		this.cursor = cursor
	}
}

class UnquotedQuoteError extends ParseError {
	/**
	 * @param {number} cursor - the cursor index where the error occurred
	 */
	constructor(cursor) {
		super('Quote found in the middle of an unquoted field', cursor)
		setName(this, 'UnquotedQuoteError')
	}
}

class DataAfterCloseError extends ParseError {
	/**
	 * @param {number} cursor - the cursor index where the error occurred
	 */
	constructor(cursor) {
		super('Data found after closing quote', cursor)
		setName(this, 'DataAfterCloseError')
	}
}

// #endregion

const csv = Object.freeze({parse, quoteCell});

// #endregion

// Node-RED: (s.match(/[\r\n]/g) || []).length
function countLineBreaks(s) {
	let count = 0;
	for (let i = 0, length = s.length; i < length; i++) {
		const c = s[i];
		if (("\r" === c) || ("\n" === c))
			count++;
	}
	return count;
}

function CSVNode(n) {
	RED.nodes.createNode(this,n)
	const node = this

	node.status({}) // clear status

	// configuration resolved by nodered2mcu
	node.template = n.template
	node.sep = n.sep
	node.quo = n.quo
	node.ret = n.ret
	node.multi = n.multi
	node.hdrin = n.hdrin
	node.hdrout = n.hdrout
	node.goodtmpl = true
	node.skip = n.skip
	node.store = []
	node.parsestrings = n.parsestrings
	node.include_empty_strings = n.include_empty_strings
	node.include_null_values = n.include_null_values
	const dontSendHeaders = node.hdrout === "none"
	const sendHeadersOnce = node.hdrout === "once"
	const sendHeadersAlways = node.hdrout === "all"
	const sendHeaders = !dontSendHeaders && (sendHeadersOnce || sendHeadersAlways)
	const quoteables = [node.sep, node.quo, "\n", "\r"]
	const templateQuoteables = [node.sep, node.quo, "\n", "\r"]
	const templateQuoteablesStrict = [',', '"', "\n", "\r"]
	let badTemplateWarnOnce = true

	const columnStringToTemplateArray = function (col, sep) {
		// NOTE: enforce strict column template parsing in RFC4180 mode
		const parsed = csv.parse(col, { separator: sep, quote: node.quo, outputStyle: 'array', strict: true })
		if (parsed.data?.length === 1) { node.goodtmpl = true } else { node.goodtmpl = false }
		return node.goodtmpl ? parsed.data[0] : null
	}
	const templateArrayToColumnString = function (template, keepEmptyColumns, separator = ',', quotables = templateQuoteablesStrict) {
		// NOTE: defaults to strict column template parsing (commas and double quotes)
		const parsed = csv.parse('', {headers: template, headersOnly:true, separator, quote: node.quo, outputStyle: 'array', strict: true })
		return keepEmptyColumns
			? parsed.headers.map(e => addQuotes(e || '', { separator, quoteables: quotables })).join(separator)
			: parsed.header // exclues empty columns
			// TODO: resolve inconsistency between CSV->JSON and JSON->CSV
			// CSV->JSON: empty columns are excluded
			// JSON->CSV: empty columns are kept in some cases
	}
	function addQuotes(cell, options) {
		options = options || {}
		return csv.quoteCell(cell, {
			quote: options.quote || node.quo || '"',
			separator: options.separator || node.sep || ',',
			quoteables: options.quoteables || quoteables
		})
	}
	const hasTemplate = (t) => t?.length > 0 && !(t.length === 1 && t[0] === '')
	let template
	try {
		template = columnStringToTemplateArray(node.template, ',') || ['']
	} catch (e) {
		node.warn(RED._("csv.errors.bad_template")) // is warning really necessary now we have status?
		node.status({ fill: "red", shape: "dot", text: RED._("csv.errors.bad_template") })
		return // dont hook up the node
	}
	const noTemplate = hasTemplate(template) === false
	node.hdrSent = false

	node.on("input", function (msg, send, done) {
		node.status({}) // clear status
		if (msg.hasOwnProperty("reset")) {
			node.hdrSent = false
		}
		if (msg.hasOwnProperty("payload")) {
			let inputData = msg.payload
			if (typeof inputData == "object") { // convert object to CSV string
				try {
					// first determine the payload kind. Array or objects? Array of primitives? Array of arrays? Just an object?
					// then, if necessary, convert to an array of objects/arrays
					let isObject = !Array.isArray(inputData) && typeof inputData === 'object'
					let isArrayOfObjects = Array.isArray(inputData) && inputData.length > 0 && typeof inputData[0] === 'object'
					let isArrayOfArrays = Array.isArray(inputData) && inputData.length > 0 && Array.isArray(inputData[0])
					let isArrayOfPrimitives = Array.isArray(inputData) && inputData.length > 0 && typeof inputData[0] !== 'object'

					if (isObject) {
						inputData = [inputData]
						isArrayOfObjects = true
						isObject = false
					} else if (isArrayOfPrimitives) {
						inputData = [inputData]
						isArrayOfArrays = true
						isArrayOfPrimitives = false
					}

					const stringBuilder = []
					if (!(noTemplate && (msg.hasOwnProperty("parts") && msg.parts.hasOwnProperty("index") && msg.parts.index > 0))) {
						template = columnStringToTemplateArray(node.template) || ['']
					}

					// build header line
					if (sendHeaders && node.hdrSent === false) {
						if (hasTemplate(template) === false) {
							if (msg.hasOwnProperty("columns")) {
								template = columnStringToTemplateArray(msg.columns || "", ",") || ['']
							}
							else {
								template = Object.keys(inputData[0]) || ['']
							}
						}
						stringBuilder.push(templateArrayToColumnString(template, true, node.sep, templateQuoteables)) // use user set separator for output data.
						if (sendHeadersOnce) { node.hdrSent = true }
					}

					// build csv lines
					for (let s = 0; s < inputData.length; s++) {
						let row = inputData[s]
						if (isArrayOfArrays) {
							/*** row is an array of arrays ***/
							const _hasTemplate = hasTemplate(template)
							const len = _hasTemplate ? template.length : row.length
							const result = []
							for (let t = 0; t < len; t++) {
								let cell = row[t]
								if (cell === undefined) { cell = "" }
								if(_hasTemplate) {
									const header = template[t]
									if (header) {
										result[t] = addQuotes(RED.util.ensureString(cell))
									}
								} else {
									result[t] = addQuotes(RED.util.ensureString(cell))
								}
							}
							stringBuilder.push(result.join(node.sep))
						} else {
							/*** row is an object ***/
							if (hasTemplate(template) === false && (msg.hasOwnProperty("columns"))) {
								template = columnStringToTemplateArray(msg.columns || "", ",")
							}
							if (hasTemplate(template) === false) {
								/*** row is an object but we still don't have a template ***/
								if (badTemplateWarnOnce === true) {
									node.warn(RED._("csv.errors.obj_csv"))
									badTemplateWarnOnce = false
								}
								template = Object.keys(row) || ['']
								const rowData = []
								for (let header in inputData[0]) {
									if (row.hasOwnProperty(header)) {
										const cell = row[header]
										if (typeof cell !== "object") {
											let cellValue = ""
											if (cell !== undefined) {
												cellValue += cell
											}
											rowData.push(addQuotes(cellValue))
										}
									}
								}
								stringBuilder.push(rowData.join(node.sep))
							} else {
								/*** row is an object and we have a template ***/
								const rowData = []
								for (let t = 0; t < template.length; t++) {
									if (!template[t]) {
										rowData.push('')
									}
									else {
										let cellValue = inputData[s][template[t]]
										if (cellValue === undefined) { cellValue = "" }
										cellValue = RED.util.ensureString(cellValue)
										rowData.push(addQuotes(cellValue))
									}
								}
								stringBuilder.push(rowData.join(node.sep)); // add separator
							}
						}
					}

					// join lines, don't forget to add the last new line
					msg.payload = stringBuilder.join(node.ret) + node.ret
					msg.columns = templateArrayToColumnString(template) // always strict commas + double quotes  for
					if (msg.payload !== '') { send(msg) }
					done()
				}
				catch (e) {
					done(e)
				}
			}
			else if (typeof inputData == "string") { // convert CSV string to object
				try {
					if (inputData.startsWith("﻿")) { inputData = inputData.slice(1) } // remove any BOM character
					let firstLine = true; // is this the first line
					let last = false
					let linecount = 0
					const has_parts = msg.hasOwnProperty("parts")
					const has_csv_parts = has_parts && msg.parts.type !== "array" && msg.parts.type !== "object"

					// determine if this is a multi part message and if so what part we are processing
					if (has_parts && (node.multi === "one" || has_csv_parts)) {
						linecount = msg.parts.index
						if (msg.parts.index > node.skip) { firstLine = false }
						if (msg.parts.hasOwnProperty("count") && (msg.parts.index + 1 >= msg.parts.count)) { last = true }
					}

					// If skip is set, compute the cursor position to start parsing from
					let _cursor = 0
					if (node.skip > 0 && linecount < node.skip) {
						for (; _cursor < inputData.length; _cursor++) {
							if (firstLine && (linecount < node.skip)) {
								if (inputData[_cursor] === "\r" || inputData[_cursor] === "\n") {
									linecount += 1
								}
								continue
							}
							break
						}
						if (_cursor >= inputData.length) {
							return // skip this line
						}
					}

					// count the number of line breaks in the string
					const noofCR = countLineBreaks(_cursor ? inputData.slice(_cursor) : inputData)

					// if we have `parts` and we are outputting multiple objects and we have more than one line
					// then we need to set firstLine to true so that we process the header line
					if (has_parts && node.multi === "mult" && noofCR > 1) {
						firstLine = true
					}

					// if we are processing the first line and the node has been set to extract the header line
					// update the template with the header line
					if (firstLine && node.hdrin === true) {
						/** @type {import('./lib/csv/index.js').CSVParseOptions} */
						const csvOptionsForHeaderRow = {
							cursor: _cursor,
							separator: node.sep,
							quote: node.quo,
							dataHasHeaderRow: true,
							headersOnly: true,
							outputStyle: 'array',
							strict: true // enforce strict parsing of the header row
						}
						try {
							const csvHeader = csv.parse(inputData, csvOptionsForHeaderRow)
							template = csvHeader.headers
							_cursor = csvHeader.cursor
						} catch (e) {
							// node.warn(RED._("csv.errors.bad_template")) // add warning?
							node.status({ fill: "red", shape: "dot", text: RED._("csv.errors.bad_template") })
							throw e
						}
					}

					// now we process the data lines
					/** @type {import('./lib/csv/index.js').CSVParseOptions} */
					const csvOptions = {
						cursor: _cursor,
						separator: node.sep,
						quote: node.quo,
						dataHasHeaderRow: false,
						headers: hasTemplate(template) ? template : null,
						outputStyle: 'object',
						includeNullValues: node.include_null_values,
						includeEmptyStrings: node.include_empty_strings,
						parseNumeric: node.parsestrings,
						strict: false // relax the strictness of the parser for data rows
					}
					const csvParseResult = csv.parse(inputData, csvOptions)
					const data = csvParseResult.data

					// output results
					if (node.multi !== "one") {
						if (has_csv_parts && noofCR <= 1) {
							if (data.length > 0) {
								node.store.push(...data)
							}
							if (msg.parts.index + 1 === msg.parts.count) {
								msg.payload = node.store
								// msg.columns = csvParseResult.header
								msg.columns = templateArrayToColumnString(csvParseResult.headers) // always strict commas + double quotes  for msg.columns
								delete msg.parts
								send(msg)
								node.store = []
							}
						}
						else {
							msg.columns = templateArrayToColumnString(csvParseResult.headers) // always strict commas + double quotes  for msg.columns
							msg.payload = data
							send(msg); // finally send the array
						}
					}
					else {
						const len = data.length
						for (let row = 0; row < len; row++) {
							const newMessage = RED.util.cloneMessage(msg)
							// newMessage.columns = csvParseResult.header
							newMessage.columns = templateArrayToColumnString(csvParseResult.headers) // always strict commas + double quotes  for msg.columns
							newMessage.payload = data[row]
							if (!has_parts) {
								newMessage.parts = {
									id: msg._msgid,
									index: row,
									count: len
								}
							}
							else {
								newMessage.parts.index -= node.skip
								newMessage.parts.count -= node.skip
								if (node.hdrin) { // if we removed the header line then shift the counts by 1
									newMessage.parts.index -= 1
									newMessage.parts.count -= 1
								}
							}
							if (last) { newMessage.complete = true }
							// newMessage._mode = 'RFC4180 mode'
							send(newMessage)
						}
						if (has_parts && last && len === 0) {
							// send({complete:true, _mode: 'RFC4180 mode'})
							send({ complete: true })
						}
					}

					node.linecount = 0
					done()
				}
				catch (e) {
					done(e)
				}
			}
			else {
				// RFC-vs-legacy mode difference: In RFC mode, we throw catchable errors and provide a status message
				const err = new Error(RED._("csv.errors.csv_js"))
				node.status({ fill: "red", shape: "dot", text: err.message })
				done(err)
			}
		}
		else {
			if (!msg.hasOwnProperty("reset")) {
				node.send(msg); // If no payload and not reset - just pass it on.
			}
			done()
		}
	})
}

RED.nodes.registerType("csv-rfc", CSVNode);
