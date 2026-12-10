# Parser Nodes

The nodes of the parser section of the Node-RED palette. Each node is documented in the Help tab of the Node-RED editor's sidebar. FlowFuse's [Node-RED core nodes](https://flowfuse.com/docs/node-red/core-nodes/parsers/) documentation has more detail and examples for each.

Implemented features are checked.

## CSV

<img class="node" src="../images/nodes/csv.png" width="112" alt="csv node"/>

- [X] Everything
- [X] RFC 4180 parser (the default for new CSV nodes)
- [X] Legacy parser

See [CSV documentation](https://flowfuse.com/docs/node-red/core-nodes/parsers/csv/) on FlowFuse.

**Note:** The CSV node is the full Node-RED implementation with small changes to reduce its RAM footprint. The RFC 4180 parser and the legacy parser are separate modules; `nodered2mcu` selects the one each CSV node uses. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

## HTML

<img class="node" src="../images/nodes/html.png" width="112" alt="html node"/>

- [X] Return the inner HTML, text, attributes, or inner HTML and attributes of each match
- [X] One message with an array, or one message per match with `msg.parts`
- [X] CSS selectors from the node or `msg.select`
- [ ] Nested property (`msg.payload` and other top-level properties only)

See [HTML documentation](https://flowfuse.com/docs/node-red/core-nodes/parsers/html/) on FlowFuse.

Results are the same as Node-RED for well-formed documents, with these differences:

- `text()` includes the contents of `<script>` and `<style>` elements.
- Character references in returned HTML use lowercase hex digits (`&#xe9;` rather than `&#xE9;`).
- htmlparser2 does not perform the HTML5 tree construction of parse5: no implied elements such as `<tbody>`, no newline dropped after `<pre>` and `<textarea>`, and different recovery from malformed HTML.
- SVG attribute names are lowercase (`viewbox` rather than `viewBox`).
- Returning attributes (`attr` and `compl`) reports an error for an element with an attribute named like a property of `Object.prototype`, such as `constructor`: the node copies attributes with `Object.assign`, and the MCU's `Object.prototype` is frozen.

As with Node-RED, CR LF and CR line endings in HTML are converted to LF before parsing.

Parsing HTML is a stretch for an MCU. Parsing takes time and quite a bit of memory. But, it works well enough to be useful for many situations. 

**Note:** The HTML node is the full Node-RED implementation. Node-RED uses [cheerio](https://cheerio.js.org) 1.0.0-rc.10 with the parse5 HTML parser; the MCU uses cheerio 1.2.0 with the htmlparser2 parser (cheerio's "slim" build), which is several times faster on a microcontroller. htmlparser2's tokenizer and parser run as native code, [`modHTMLParser.c`](https://github.com/phoddie/node-red-mcu/tree/main/nodes/parser/html), a port that builds the same DOM. Serializing (`html()`, `xml()`) and `text()` are native too, `nodes/parser/html/modHTMLSerializer.c`, a port of dom-serializer and domutils that gives the same results. The rest of cheerio is JavaScript. The HTML node adds about 350 KB of flash, including about 28 KB of native code. The bundle is built and patched for XS by `nodes/parser/html/bundle/build.mjs`. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

## JSON

<img class="node" src="../images/nodes/json.png" width="112" alt="json node"/>

- [X] Convert between JSON String & Object, Always Convert to JSON String, Always Convert to JSON Object
- [X] Format JSON string
- [ ] JSON Schema validation (a message with `msg.schema` is reported as an error)

See [JSON documentation](https://flowfuse.com/docs/node-red/core-nodes/parsers/json/) on FlowFuse.

## XML

<img class="node" src="../images/nodes/xml.png" width="112" alt="xml node"/>

- [X] XML to object, object to XML, with the same results as Node-RED
- [X] Attribute and text property names, from the node or `msg.options`
- [X] `msg.options` `headless` and `renderOpts` `{pretty: false}`
- [ ] Other `msg.options` (an error)
- [ ] Pretty printing
- [ ] Nested property (`msg.payload` and other top-level properties only)

See [XML documentation](https://flowfuse.com/docs/node-red/core-nodes/parsers/xml/) on FlowFuse.

**Note:** The XML node is the full Node-RED implementation, using the Moddable SDK XML parser in place of xml2js. Unlike xml2js, the parser rejects content after the root element. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).

Implemented using the XML module by Mark Wharton in the Moddable SDK.

## YAML

<img class="node" src="../images/nodes/yaml.png" width="112" alt="yaml node"/>

- [X] YAML to object, object to YAML, with the same results as Node-RED
- [ ] Nested property (`msg.payload` and other top-level properties only)

See [YAML documentation](https://flowfuse.com/docs/node-red/core-nodes/parsers/yaml/) on FlowFuse.

**Note:** The YAML node is the full Node-RED implementation, with the same YAML library as Node-RED ([js-yaml](https://github.com/nodeca/js-yaml)). js-yaml is large: about 60 KB of bytecode. This is possible by using the [Compatibility Node](../internals/creating-nodes.md#compatibility-node).
