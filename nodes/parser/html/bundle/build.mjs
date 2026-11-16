/*
	Builds ../cheerio.js: cheerio 1.2.0's slim entry point (htmlparser2, no parse5) as one ES module, patched for XS.

		npm install
		npm run build

	package.json pins cheerio and esbuild, and forces entities 7.0.1 for every dependency. That leaves one copy of entities,
	and avoids entities 4.5's decoding table, whose surrogate pairs XS's UTF-8 strings would corrupt.

	Every patch must apply exactly as many times as expected, or the build fails. A new cheerio version needs the patches reviewed.
*/

import fs from "fs";
import vm from "vm";
import * as esbuild from "esbuild";

const output = new URL("../cheerio.js", import.meta.url);

const result = await esbuild.build({
	entryPoints: [new URL("./entry.mjs", import.meta.url).pathname],
	bundle: true,
	format: "esm",
	platform: "neutral",
	conditions: ["import"],
	mainFields: ["module", "main"],
	legalComments: "none",		// the licenses are collected in the header instead
	metafile: true,
	write: false,
});
let s = result.outputFiles[0].text;

function patch(name, from, to, count = 1) {
	const parts = s.split(from);
	if (parts.length - 1 !== count)
		throw new Error(`patch "${name}": expected ${count}, found ${parts.length - 1}`);
	s = parts.join(to);
}

// 1. Preload: a RegExp created during preload is immutable, so a global RegExp cannot update lastIndex. Use a RAM copy, made on first use.
s = `// XS preload: a RegExp created during preload is immutable, so a global RegExp cannot update lastIndex. Use a RAM copy, made on first use.
let __xsRegExps;
function __xsRegExp(re) {
  __xsRegExps ??= new Map();
  let copy = __xsRegExps.get(re);
  if (!copy)
    __xsRegExps.set(re, copy = new RegExp(re));
  return copy;
}
` + s;
patch("getEscaper RegExp", `  return function escape2(data2) {
    let match;
    let lastIndex = 0;
    let result = "";
    while (match = regex.exec(data2)) {`, `  return function escape2(data2) {
    let match;
    let lastIndex = 0;
    let result = "";
    const regex2 = __xsRegExp(regex);
    while (match = regex2.exec(data2)) {`);
patch("reEscape", "str.replace(reEscape, funescape)", "str.replace(__xsRegExp(reEscape), funescape)");
patch("reChars", `value.replace(reChars, "\\\\$&")`, `value.replace(__xsRegExp(reChars), "\\\\$&")`);
patch("r20", `.replace(r20, "+")`, `.replace(__xsRegExp(r20), "+")`);
patch("rCRLF", `.replace(rCRLF, "\\r\\n")`, `.replace(__xsRegExp(rCRLF), "\\r\\n")`, 2);

// 2. entities decodes its tables from base64 with atob or Buffer, which XS does not have. This runs at preload.
patch("decodeBase64", `function decodeBase64(input) {
`, `function decodeBase64(input) {
  if (typeof Uint8Array.fromBase64 === "function") {		// XS: no atob or Buffer
    const bytes = Uint8Array.fromBase64(input);
    const out = new Uint16Array(bytes.length >> 1);
    for (let index2 = 0; index2 < out.length; index2++)
      out[index2] = bytes[2 * index2] | bytes[2 * index2 + 1] << 8;
    return out;
  }
`);

// 3. Performance: replace references to TypeScript enum objects (Enum.Member) with their values, as `const enum` would.
// Each reference is otherwise a property lookup, many of them in the tokenizer's switch.
{
	const re = /^var ([A-Za-z_$][\w$]*);\n\(function\(([A-Za-z_$][\w$]*)\) \{\n([\s\S]*?)\n\}\)\(\1 \|\| \(\1 = \{\}\)\);$/gm;
	const enums = [];
	for (const m of s.matchAll(re)) {
		const [, name, param, body] = m;
		enums.push({name, value: vm.runInNewContext(`(function(${param}) {\n${body}\n})(globalThis.e = {}); e`)});
	}
	let total = 0;
	for (const {name, value} of enums) {
		const ref = new RegExp(`(?<![\\w$.])${name.replace("$", "\\$")}\\.([A-Za-z_$][\\w$]*)\\b(?!\\s*=[^=])`, "g");
		const before = s.slice(0, s.indexOf(`var ${name};\n(function(`));
		const definition = s.slice(before.length).match(new RegExp(`^var ${name.replace("$", "\\$")};\\n\\(function[\\s\\S]*?\\}\\)\\(${name.replace("$", "\\$")} \\|\\| \\(${name.replace("$", "\\$")} = \\{\\}\\)\\);`))[0];
		const after = s.slice(before.length + definition.length);
		const replace = text => text.replace(ref, (all, member) => {
			if (!(member in value))
				return all;
			total++;
			return (typeof value[member] === "string") ? JSON.stringify(value[member]) : String(value[member]);
		});
		s = replace(before) + definition + replace(after);
	}
	if (total < 300)
		throw new Error(`enum inlining: only ${total} references`);
	console.log(`enums: ${enums.length} inlined at ${total} references`);
}

// 4. Performance: domhandler's Text, Comment, CDATA and Document pass super(...arguments), which makes an arguments object and iterates it.
patch("super(...arguments)", `  constructor() {
    super(...arguments);`, `  constructor(a) {		// XS: was super(...arguments); the parent takes one parameter
    super(a);`, 4);

// 5. Performance: [length - 1] on an empty array is a property lookup of "-1".
patch("addNode at(-1)", `    const parent2 = this.tagStack[this.tagStack.length - 1];
    const previousSibling = parent2.children[parent2.children.length - 1];`, `    const parent2 = this.tagStack.at(-1);		// XS: at(-1); [length - 1] on an empty array is a slow property lookup of "-1"
    const previousSibling = parent2.children.at(-1);`);

// 6. Performance: with decodeEntities, skip text and quoted attribute values with native searches, instead of dispatching each character.
patch("stateText skip", `    } else if (this.decodeEntities && c === 38) {
      this.startEntity();
    }
  }
  stateSpecialStartSequence(c) {`, `    } else if (this.decodeEntities && c === 38) {
      this.startEntity();
    } else if (this.decodeEntities) {
      this.xsSkipTo("<");
    }
  }
  // XS: with decodeEntities, skip to the next \`c\` or "&" using native searches, instead of dispatching each character.
  // The position of the next "&" is cached so that a document with few "&" is not searched to its end each time.
  xsSkipTo(c) {
    const buffer = this.buffer;
    const from = this.index - this.offset + 1;
    let end = buffer.indexOf(c, from);
    if (end < 0)
      end = buffer.length;
    if ((this.xsAmpOffset !== this.offset) || (this.xsAmpLength !== buffer.length) || !(this.xsAmp >= from)) {
      this.xsAmpOffset = this.offset;
      this.xsAmpLength = buffer.length;
      this.xsAmp = buffer.indexOf("&", from);
      if (this.xsAmp < 0)
        this.xsAmp = buffer.length;
    }
    if (this.xsAmp < end)
      end = this.xsAmp;
    this.index = end + this.offset - 1;
  }
  stateSpecialStartSequence(c) {`);
patch("handleInAttributeValue skip", `    } else if (this.decodeEntities && c === 38) {
      this.startEntity();
    }
  }
  stateInAttributeValueDoubleQuotes(c) {`, `    } else if (this.decodeEntities && c === 38) {
      this.startEntity();
    } else if (this.decodeEntities) {
      this.xsSkipTo(quote === 34 ? '"' : "'");
    }
  }
  stateInAttributeValueDoubleQuotes(c) {`);

// 7. Performance: inline shouldContinue() in the tokenizer's loop.
patch("shouldContinue", `    while (this.shouldContinue()) {
      const c = this.buffer.charCodeAt(this.index - this.offset);`, `    while (this.index < this.buffer.length + this.offset && this.running) {		// XS: shouldContinue() inlined
      const c = this.buffer.charCodeAt(this.index - this.offset);`);

// 8. Performance: order the tokenizer's switch by measured frequency; the switch is a linear chain of comparisons.
{
	const head = `      const c = this.buffer.charCodeAt(this.index - this.offset);\n      switch (this.state) {\n`;
	const start = s.indexOf(head);
	if ((start < 0) || (s.indexOf(head, start + 1) >= 0))
		throw new Error("switch order: tokenizer switch not found once");
	const j = start + head.length;
	const k = s.indexOf(`      }\n      this.index++;`, j);
	const body = s.slice(j, k);
	const cases = [...body.matchAll(/        case (\d+): \{\n          this\.\w+\(c?\);\n          break;\n        \}\n/g)];
	if ((cases.map(m => m[0]).join("") !== body) || (cases.length !== 26))
		throw new Error(`switch order: unexpected switch body (${cases.length} cases)`);
	const first = ["1", "9", "3", "8", "12", "2", "6"];		// Text, InAttributeName, InTagName, BeforeAttributeName, InAttributeValueDq, BeforeTagName, InClosingTagName
	const ordered = [...first.map(n => cases.find(m => m[1] === n)), ...cases.filter(m => !first.includes(m[1]))];
	s = s.slice(0, j) + "        // XS: cases ordered by measured frequency; the switch is a linear chain of comparisons\n" + ordered.map(m => m[0]).join("") + s.slice(k);
}

// 9. HTML parsing normalizes CR LF and CR to LF before tokenizing, as parse5 (which Node-RED uses) does. htmlparser2 does not.
// This keeps returned text and HTML the same as Node-RED's, and smaller. XML mode is left alone, as Node-RED's cheerio parses XML with htmlparser2 too.
// It is done in parseDocument (11, below), whose only caller is cheerio's parse: the native parser normalizes the strings it copies from the input,
// without a normalized copy of the whole input. Only the JavaScript Parser's path makes the copy.

// 11. Performance: parseDocument uses the native tokenizer and parser in ../modHTMLParser.c, a port of htmlparser2's Tokenizer and Parser
// and of entities' EntityDecoder. It calls the DomHandler as the JavaScript Parser does. The JavaScript Parser remains for the cases
// the port does not handle: a non-string, a custom Tokenizer, and start and end indices.
{
	const ported = { htmlparser2: "10.1.0", entities: "7.0.1" };
	for (const [name, version] of Object.entries(ported)) {
		const json = JSON.parse(fs.readFileSync(new URL(`./node_modules/${name}/package.json`, import.meta.url)));
		if (json.version !== version)
			throw new Error(`native parser: ported from ${name} ${version}, found ${json.version}; review ../modHTMLParser.c`);
	}
}
patch("native parseDocument", `function parseDocument(data2, options) {
  const handler = new DomHandler(void 0, options);
  new Parser(handler, options).end(data2);
  return handler.root;
}`, `function parseDocument(data2, options) {
  const handler = new DomHandler(void 0, options);
  if ((typeof data2 === "string") && !options?.Tokenizer && !options?.withStartIndices && !options?.withEndIndices) {		// XS: native Tokenizer and Parser (modHTMLParser.c)
    const xmlMode = !!options?.xmlMode;		// options as Parser and Tokenizer compute them
    const flags = (xmlMode ? 1 : 0) |
      (((options?.decodeEntities === void 0) || options.decodeEntities) ? 2 : 0) |
      ((options?.lowerCaseTags ?? !xmlMode) ? 4 : 0) |
      ((options?.lowerCaseAttributeNames ?? !xmlMode) ? 8 : 0) |
      ((options?.recognizeSelfClosing ?? xmlMode) ? 16 : 0) |
      (options?.recognizeCDATA ? 32 : 0) |
      (xmlMode ? 0 : 64);		// normalize newlines in HTML, as parse5 does
    native("xs_htmlparser_parse")(data2, handler, flags, (xmlMode ? xmlDecodeTree : htmlDecodeTree).buffer);
  }
  else {
    if (!options?.xmlMode && (typeof data2 === "string") && data2.includes("\\r"))		// XS: normalize newlines in HTML, as parse5 does
      data2 = data2.replaceAll("\\r\\n", "\\n").replaceAll("\\r", "\\n");
    new Parser(handler, options).end(data2);
  }
  return handler.root;
}
void Object.prototype.__proto__;		// XS: keeps the __proto__ accessor from being stripped. An attribute named __proto__ reaches its setter when the HTML node copies attributes with Object.assign`);
// The native parser's tag table, from the sets in htmlparser2's Parser.js, so the two use exactly the same data.
{
	const parser = fs.readFileSync(new URL("./node_modules/htmlparser2/dist/esm/Parser.js", import.meta.url), "utf8");
	const start = parser.indexOf("const formTags"), end = parser.indexOf("const reNameEnd");
	if ((start < 0) || (end < start))
		throw new Error("native parser: Parser.js sets not found");
	const { openImpliesClose, voidElements, foreignContextElements, htmlIntegrationElements } = new Function(parser.slice(start, end) + "return { openImpliesClose, voidElements, foreignContextElements, htmlIntegrationElements };")();
	const closable = [...new Set([...openImpliesClose.values()].flatMap(set => [...set]))].sort();
	if (closable.length > 32)
		throw new Error("native parser: more than 32 names closed implicitly");
	const names = [...new Set([...openImpliesClose.keys(), ...closable, ...voidElements, ...foreignContextElements, ...htmlIntegrationElements, "p", "br"])].sort();	// UTF-16 order is byte order for these ASCII names, as the C's bsearch with c_strcmp needs
	const id = name => `kClose_${name.replace(/[^a-z0-9]/g, "_")}`;
	const lines = [`// generated by bundle/build.mjs from htmlparser2 ${JSON.parse(fs.readFileSync(new URL("./node_modules/htmlparser2/package.json", import.meta.url))).version} Parser.js: do not edit`];
	closable.forEach((name, i) => lines.push(`#define ${id(name)} (1UL << ${i})`));
	lines.push(`static const HTMLTag gTags[] = {`);
	for (const name of names) {
		const implies = openImpliesClose.has(name) ? [...openImpliesClose.get(name)].map(id).join(" | ") : "0";
		const bit = closable.includes(name) ? id(name) : "0";
		const flags = [voidElements.has(name) && "kTagVoid", foreignContextElements.has(name) && "kTagForeign", htmlIntegrationElements.has(name) && "kTagIntegration", (name === "p") && "kTagP", (name === "br") && "kTagBR"].filter(Boolean).join(" | ") || "0";
		lines.push(`\t{ "${name}", ${implies}, ${bit}, ${flags} },`);
	}
	lines.push(`};`);
	fs.writeFileSync(new URL("../modHTMLParserTags.h", import.meta.url), lines.join("\n") + "\n");
	console.log(`native parser: ${names.length} tag names, ${closable.length} closed implicitly`);
}

// 12. Performance: dom-serializer's render (html(), xml()) and domutils' textContent (text()) are native, in ../modHTMLSerializer.c, a port of them
// and of entities' encodeXML, escapeText and escapeAttribute. It appends to one buffer, where the JavaScript builds and concatenates a string
// for each node, attribute and escaped character. The JavaScript render is removed: the port handles all of its options.
{
	const ported = { "dom-serializer": "2.0.0", domutils: "3.2.2", entities: "7.0.1" };
	for (const [name, version] of Object.entries(ported)) {
		const json = JSON.parse(fs.readFileSync(new URL(`./node_modules/${name}/package.json`, import.meta.url)));
		if (json.version !== version)
			throw new Error(`native serializer: ported from ${name} ${version}, found ${json.version}; review ../modHTMLSerializer.c`);
	}
	const from = "// node_modules/dom-serializer/lib/esm/foreignNames.js\n", to = "// node_modules/domutils/lib/esm/stringify.js\n";
	const start = s.indexOf(from), end = s.indexOf(to);
	if ((start < 0) || (end < start) || (s.indexOf(from, start + 1) >= 0) || (s.indexOf(to, end + 1) >= 0))
		throw new Error("native serializer: dom-serializer section not found once");
	const section = s.slice(start, end);
	const declared = [...section.matchAll(/^(?:var|const|function) ([A-Za-z_$][\w$]*)/gm)].map(m => m[1]).sort().join(" ");
	const expected = "attributeNames elementNames esm_default foreignElements foreignModeIntegrationPoints formatAttributes render renderCdata renderComment renderDirective renderNode renderTag renderText replaceQuotes singleTag unencodedElements";
	if (declared !== expected)
		throw new Error(`native serializer: dom-serializer declares ${declared}`);
	s = s.slice(0, start) + `// node_modules/dom-serializer/lib/esm/index.js
function render(node, options = {}) {		// XS: native (modHTMLSerializer.c); options as flags
  const encodeEntities = options.encodeEntities;
  const flags = (options.xmlMode ? 1 : 0) |
    ((options.xmlMode === "foreign") ? 2 : 0) |
    (((encodeEntities ?? options.decodeEntities) !== false) ? 4 : 0) |
    ((encodeEntities === "utf8") ? 8 : 0) |
    (options.emptyAttrs ? 16 : 0) |
    (options.selfClosingTags ? 32 : 0) |
    ((options.selfClosingTags !== false) ? 64 : 0);
  return native("xs_domserializer_render")(node, flags, Object.keys);
}
const esm_default = render;

` + s.slice(end);
	for (const name of expected.split(" ").filter(name => (name !== "render") && (name !== "esm_default"))) {
		if (new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(s))
			throw new Error(`native serializer: ${name} is used outside dom-serializer`);
	}
}
patch("native textContent", `function textContent(node) {
  if (Array.isArray(node))
    return node.map(textContent).join("");
  if (hasChildren(node) && !isComment(node)) {
    return textContent(node.children);
  }
  if (isText(node))
    return node.data;
  return "";
}`, `function textContent(node) {
  if (Array.isArray(node))
    return node.map(textContent).join("");
  return native("xs_domutils_textContent")(node);		// XS: native (modHTMLSerializer.c)
}`);
// The native serializer's name sets and maps, from dom-serializer's sources, so the two use exactly the same data.
{
	const dir = new URL("./node_modules/dom-serializer/lib/esm/", import.meta.url);
	const { elementNames, attributeNames } = await import(new URL("foreignNames.js", dir));
	const index = fs.readFileSync(new URL("index.js", dir), "utf8");
	const sets = {};
	for (const name of ["unencodedElements", "singleTag", "foreignModeIntegrationPoints", "foreignElements"]) {
		const m = index.match(new RegExp(`^const ${name} = new Set\\((\\[[^\\]]*\\])\\);`, "m"));
		if (!m)
			throw new Error(`native serializer: dom-serializer's ${name} not found`);
		sets[name] = new Function(`return ${m[1]};`)();
	}
	const names = [...Object.values(sets).flat(), ...elementNames.keys(), ...elementNames.values(), ...attributeNames.keys(), ...attributeNames.values()];
	if (names.some(name => !/^[\x21-\x7E]+$/.test(name) || name.includes('"') || name.includes("\\")))
		throw new Error("native serializer: a name is not printable ASCII");
	const byKey = (a, b) => (a < b) ? -1 : (a > b) ? 1 : 0;		// UTF-16 order is byte order for these ASCII names, as the C's binary search with c_strcmp needs
	const version = JSON.parse(fs.readFileSync(new URL("./node_modules/dom-serializer/package.json", import.meta.url))).version;
	const lines = [`// generated by bundle/build.mjs from dom-serializer ${version} index.js and foreignNames.js: do not edit`];
	for (const [name, values] of Object.entries(sets))
		lines.push(`static const char *const g${name[0].toUpperCase()}${name.slice(1)}[] = { ${[...values].sort(byKey).map(n => `"${n}"`).join(", ")} };`);
	for (const [name, map] of Object.entries({ elementNames, attributeNames })) {
		lines.push(`static const char *const g${name[0].toUpperCase()}${name.slice(1)}[][2] = {`);
		for (const [key, value] of [...map].sort((a, b) => byKey(a[0], b[0])))
			lines.push(`\t{ "${key}", "${value}" },`);
		lines.push(`};`);
	}
	fs.writeFileSync(new URL("../modHTMLSerializerNames.h", import.meta.url), lines.join("\n") + "\n");
	console.log(`native serializer: ${elementNames.size} element names, ${attributeNames.size} attribute names`);
}

// 10. Preload: the XS linker warns about module variables that are not const and objects that are not frozen, which cost RAM.
// a. TypeScript enum objects, built by an IIFE, become const and frozen.
{
	let count = 0;
	s = s.replace(/^var ([A-Za-z_$][\w$]*);\n(\(function\(([A-Za-z_$][\w$]*)\) \{\n[\s\S]*?\n\}\))\(\1 \|\| \(\1 = \{\}\)\);$/gm, (all, name, iife) => {
		count++;
		return `const ${name} = {};		// XS: const and frozen for preload\n${iife}(${name});\nObject.freeze(${name});`;
	});
	console.log(`preload: ${count} enum objects frozen`);
}
// b. Top-level var declarations that are never assigned again become const.
{
	const names = [...s.matchAll(/^var ([A-Za-z_$][\w$]*) = /gm)].map(m => m[1]);
	let count = 0;
	for (const name of names) {
		const n = name.replaceAll("$", "\\$");
		const assigned = new RegExp(`(?<![\\w$.])${n}\\s*(?:\\*\\*|<<|>>>?|[-+*/%&|^]|&&|\\|\\||\\?\\?)?=(?!=)|(?:\\+\\+|--)\\s*${n}(?![\\w$])|(?<![\\w$.])${n}\\s*(?:\\+\\+|--)`, "g");
		if ([...s.matchAll(assigned)].length !== 1)		// the declaration itself
			continue;
		patch(`const ${name}`, `\nvar ${name} = `, `\nconst ${name} = `);
		count++;
	}
	console.log(`preload: ${count} of ${names.length} top-level var declarations made const`);
}
// c. Parameters captured by closures that are created during preload become const copies.
patch("__copyProps", `const __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))`, `const __copyProps = (to, from_, except, desc) => {
  const from = from_;		// XS: const for preload
  if (from && typeof from === "object" || typeof from === "function") {
    for (const key of __getOwnPropNames(from))`);
patch("getEscaper", `function getEscaper(regex, map2) {
`, `function getEscaper(regex_, map2_) {
  const regex = regex_, map2 = map2_;		// XS: const for preload
`);
patch("dynamicStatePseudo", `function dynamicStatePseudo(name) {
`, `function dynamicStatePseudo(name_) {
  const name = name_;		// XS: const for preload
`);
patch("_getMatcher", `  return function(fn, ...postFns) {
    return function(selector) {`, `  return function(fn, ...postFns_) {
    const postFns = Object.freeze(postFns_);		// XS: const and frozen for preload
    return function(selector) {`);

// e. The linker freezes every function created during preload, including boolbase's trueFunc and falseFunc. css-select's compileToken sets
//    shouldTestNextSiblings on the compiled query, which is trueFunc for "*", so selectors with "*" threw. The flag is false for them: a sibling
//    test always compiles to a new function. Readers default it to false.
patch("shouldTestNextSiblings", `  query.shouldTestNextSiblings = shouldTestNextSiblings;
  return query;`, `  if (Object.isExtensible(query))		// XS: preload freezes functions, including boolbase's trueFunc and falseFunc, which "*" compiles to; their flag is false
    query.shouldTestNextSiblings = shouldTestNextSiblings;
  return query;`);

// d. Module tables are frozen at the end of the module body. Their properties are not changed after initialization.
// Not frozen, because they are changed at runtime:
// - cheerio's defaultOpts: css-select adds adapter and equals to the options it is given.
// - boolbase's trueFunc and falseFunc: css-select sets shouldTestNextSiblings on the function it compiles, which may be one of them.
//   So the boolbase namespace objects are frozen, but not deeply.
{
	const deep = [
		"slim_exports", "static_exports", "esm_exports", "esm_exports2",
		"defaultOpts2", "defaultOptions",
		"Sequences", "Checks", "MEDIA_KEYS_STRING", "MEDIA_KEYS_INT",
		"attributeRules", "filters", "pseudos", "aliases", "subselects",
		"PLACEHOLDER_ELEMENT", "DESCENDANT_TOKEN", "FLEXIBLE_DESCENDANT_TOKEN", "SCOPE_TOKEN", "UNIVERSAL_SELECTOR", "SCOPE_PSEUDO",
	];
	const shallow = ["import_boolbase", "import_boolbase2", "import_boolbase3", "import_boolbase4", "import_boolbase5", "boolbase7"];
	for (const name of [...deep, ...shallow]) {
		if (!s.includes(`\nconst ${name} = `))
			throw new Error(`preload: table ${name} is not a const`);
	}
	patch("freeze tables", "\nexport {\n", `
// XS: preload; freeze the module's tables, so they stay in flash
Object.freeze({${deep.join(", ")}}, true);
for (const namespace of [${shallow.join(", ")}]) {
  Object.freeze(namespace);
  Object.freeze(namespace.default);
}

export {
`);
}

// header: provenance and the license of each bundled package
const packages = [...new Set(Object.keys(result.metafile.inputs).filter(p => p.startsWith("node_modules/")).map(p => p.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)[1]))].sort();
let header = `/*
	cheerio 1.2.0 (https://cheerio.js.org), slim entry point, bundled by esbuild and patched for XS by bundle/build.mjs. Generated: do not edit.

	Packages:
`;
for (const p of packages) {
	const json = JSON.parse(fs.readFileSync(new URL(`./node_modules/${p}/package.json`, import.meta.url)));
	header += `	- ${p} ${json.version} (${json.license})\n`;
}
for (const p of packages) {
	const dir = new URL(`./node_modules/${p}/`, import.meta.url);
	const file = fs.readdirSync(dir).find(f => /^licen[cs]e/i.test(f));
	if (!file) {
		const json = JSON.parse(fs.readFileSync(new URL("package.json", dir)));
		header += `\n	${p}: ${json.license}, by ${json.author?.name ?? json.author} (the package has no license file)\n`;
		continue;
	}
	header +=`\n	${p}:\n\n` + fs.readFileSync(new URL(file, dir), "utf8").trim().replaceAll("*/", "* /").split("\n").map(l => l ? "\t" + l : l).join("\n") + "\n";
}
header += "*/\n\n";

fs.writeFileSync(output, header + s);
console.log(`wrote ${output.pathname}: ${(header + s).length} bytes`);
