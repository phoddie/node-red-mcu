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
	based on Node-RED 5.0.9
	modified to work with nodered2mcu: the xml2js parseString and Builder it uses are implemented here,
	with the Moddable SDK XML parser. xml2js default behavior is supported; of msg.options, only
	attrkey, charkey, headless, and renderOpts {pretty: false} are.
	Not using XML.escape() to ensure byte identical output with Node-RED's XML Node.
*/

import XML from "xml";

function parseString(value, options, callback) {		// as xml2js parseString
	let result = null;
	try {
		for (const option in options) {
			if (("async" !== option) && ("attrkey" !== option) && ("charkey" !== option))
				throw new Error(`xml2js option ${option} unimplemented`);
		}
		if (value.trim()) {		// as xml2js: no document is null
			const root = XML.parse(value, false);
			result = {[root.name]: parseElement(root, options.attrkey, options.charkey)};
		}
	}
	catch (e) {
		return void callback(e);
	}
	callback(null, result);
}

class Builder {		// as xml2js Builder
	#options;
	constructor(options) {
		for (const option in options) {
			if (("async" !== option) && ("attrkey" !== option) && ("charkey" !== option) && ("headless" !== option) && ("renderOpts" !== option))
				throw new Error(`xml2js option ${option} unimplemented`);
		}
		if ((false !== options.renderOpts?.pretty) || (Object.keys(options.renderOpts).length > 1))
			throw new Error("xml2js renderOpts unimplemented: only {pretty: false}");
		this.#options = options;
	}
	buildObject(rootObj) {
		let rootName = "root";
		const keys = Object.keys(rootObj);
		if (1 === keys.length) {
			rootName = keys[0];
			rootObj = rootObj[rootName];
		}
		const xml = buildElement(rootName, rootObj, this.#options.attrkey ?? "$", this.#options.charkey ?? "_");
		return this.#options.headless ? xml : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xml}`;
	}
}

function parseElement(element, attrkey, charkey) {		// as xml2js with default options (explicitArray, no trimming)
	const obj = {[charkey]: ""};
	if (element.attributes) {
		const attributes = obj[attrkey] = {};
		for (const attribute of element.attributes)
			attributes[attribute.name] = attribute.value;
	}
	if (element.elements) {
		for (const child of element.elements) {
			if (undefined === child.name)
				obj[charkey] += child.text;
			else {
				const value = parseElement(child, attrkey, charkey);
				if (Object.hasOwn(obj, child.name))
					obj[child.name].push(value);
				else
					obj[child.name] = [value];
			}
		}
	}
	let empty = "";
	if (!obj[charkey].trim()) {		// whitespace only: dropped
		empty = obj[charkey];
		delete obj[charkey];
	}
	const keys = Object.keys(obj);
	if (!keys.length)
		return empty;
	if ((1 === keys.length) && (charkey === keys[0]))
		return obj[charkey];
	return obj;
}

function buildElement(name, obj, attrkey, charkey) {		// as xml2js Builder render
	let attributes = "", content = "";
	if ("object" !== typeof obj)
		content = escapeText(String(obj));
	else if (Array.isArray(obj)) {
		for (const index in obj) {
			const child = obj[index];
			for (const key in child)
				content += buildElement(key, child[key], attrkey, charkey);
		}
	}
	else {
		for (const key in obj) {
			if (!Object.hasOwn(obj, key))
				continue;
			const child = obj[key];
			if (key === attrkey) {
				if ("object" === typeof child) {
					for (const attribute in child) {
						if (null != child[attribute])
							attributes += ` ${attribute}="${escapeAttribute(String(child[attribute]))}"`;
					}
				}
			}
			else if (key === charkey)
				content += escapeText(String(child));
			else if (Array.isArray(child)) {
				for (const index in child)
					content += buildElement(key, child[index], attrkey, charkey);
			}
			else if ("object" === typeof child)
				content += buildElement(key, child, attrkey, charkey);
			else
				content += buildElement(key, (child ?? "").toString(), attrkey, charkey);
		}
	}
	return content ? `<${name}${attributes}>${content}</${name}>` : `<${name}${attributes}/>`;
}

function escapeText(text) {		// as xmlbuilder
	return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\r", "&#xD;");
}

function escapeAttribute(text) {		// as xmlbuilder
	return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;").replaceAll("\t", "&#x9;").replaceAll("\n", "&#xA;").replaceAll("\r", "&#xD;");
}

    function XMLNode(n) {
        RED.nodes.createNode(this,n);
        this.attrkey = n.attr;
        this.charkey = n.chr;
        this.property = n.property||"payload";
        var node = this;
        this.on("input", function(msg,send,done) {
            var value = RED.util.getMessageProperty(msg,node.property);
            if (value !== undefined) {
                var options;
                if (typeof value === "object") {
                    options = {renderOpts:{pretty:false}};
                    if (msg.hasOwnProperty("options") && typeof msg.options === "object") { options = msg.options; }
                    options.async = false;
                    var builder = new Builder(options);
                    value = builder.buildObject(value, options);
                    RED.util.setMessageProperty(msg,node.property,value);
                    send(msg);
                    done();
                }
                else if (typeof value == "string") {
                    options = {};
                    if (msg.hasOwnProperty("options") && typeof msg.options === "object") { options = msg.options; }
                    options.async = true;
                    options.attrkey = node.attrkey || options.attrkey || '$';
                    options.charkey = node.charkey || options.charkey || '_';
                    parseString(value, options, function (err, result) {
                        if (err) { done(err); }
                        else {
                            RED.util.setMessageProperty(msg,node.property,result);
                            send(msg);
                            done();
                        }
                    });
                }
                else { node.warn(RED._("xml.errors.xml_js")); done(); }
            }
            else { send(msg); done(); } // If no property - just pass it on.
        });
    }
    RED.nodes.registerType("xml",XMLNode);
