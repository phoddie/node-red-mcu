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
	Modified for Node-RED MCU (from Node-RED 5.0.9)

		- move TriggerNode, and the functions it creates for each node, to top level (reduces RAM use); their state is on the node
		- use __op1 and __op2 (created by nodered2mcu) to access properties instead of RED.util.evaluateNodeProperty
		- __op1 and __op2 are synchronous, so no Promises where evaluateNodeProperty needed them
		- "payl" has no __op2 (it sends the latest message)
		- import mustache instead of using require
		- op1/op2 type/value mapping moved to nodered2mcu
		- Map, instead of object, for node.topics and node.npay
	
*/

import mustache from "mustache";
function TriggerNode(n) {
	RED.nodes.createNode(this,n);
	this.__op1 = n.__op1;
	this.__op2 = n.__op2;
	this.bytopic = n.bytopic || "all";
/*
	this.op1 = n.op1 || "1";
	this.op2 = n.op2 || "0";
	this.op1type = n.op1type || "str";
	this.op2type = n.op2type || "str";
*/
	this.op1 = n.op1;
	this.op2 = n.op2;
	this.op1type = n.op1type;
	this.op2type = n.op2type;
	this.second = (n.outputs == 2) ? true : false;
	this.topic = n.topic || "topic";
/*
	if (this.op1type === 'val') {
		if (this.op1 === 'true' || this.op1 === 'false') {
			this.op1type = 'bool'
		} else if (this.op1 === 'null') {
			this.op1type = 'null';
			this.op1 = null;
		} else {
			this.op1type = 'str';
		}
	}
	if (this.op2type === 'val') {
		if (this.op2 === 'true' || this.op2 === 'false') {
			this.op2type = 'bool'
		} else if (this.op2 === 'null') {
			this.op2type = 'null';
			this.op2 = null;
		} else {
			this.op2type = 'str';
		}
	}
*/
	this.extend = n.extend || "false";
	this.overrideDelay = n.overrideDelay || false;
	this.units = n.units || "ms";
	this.reset = n.reset || '';
	this.duration = parseFloat(n.duration);
	if (isNaN(this.duration)) {
		this.duration = 250;
	}
	if (this.duration < 0) {
		this.loop = true;
		this.duration = this.duration * -1;
		this.extend = false;
	}

	if (this.units == "s") { this.duration = this.duration * 1000; }
	if (this.units == "min") { this.duration = this.duration * 1000 * 60; }
	if (this.units == "hr") { this.duration = this.duration * 1000 *60 * 60; }

//	this.op1Templated = (this.op1type === 'str' && this.op1.indexOf("{{") != -1);
//	this.op2Templated = (this.op2type === 'str' && this.op2.indexOf("{{") != -1);
	if (n.op1Templated) this.op1Templated = true;
	if (n.op2Templated) this.op2Templated = true;
//	if ((this.op1type === "num") && (!isNaN(this.op1))) { this.op1 = Number(this.op1); }
//	if ((this.op2type === "num") && (!isNaN(this.op2))) { this.op2 = Number(this.op2); }
	//if (this.op1 == "null") { this.op1 = null; }
	//if (this.op2 == "null") { this.op2 = null; }
	//try { this.op1 = JSON.parse(this.op1); }
	//catch(e) { this.op1 = this.op1; }
	//try { this.op2 = JSON.parse(this.op2); }
	//catch(e) { this.op2 = this.op2; }

	const node = this;
	this.topics = new Map;

	this.npay = new Map;
	this.pendingMessages = [];
	this.activeMessagePromise = null;
	this.processMessageQueue = processMessageQueue;

	this.on('input', function(msg, send, done) {
		this.processMessageQueue({msg, send, done});
	});

	this.processMessage = processMessage;
	this.on("close", function() {
		for (const [t, entry] of node.topics) {
			/* istanbul ignore else  */
			if (entry) {
				if (node.loop === true) { clearInterval(entry.tout); }
				else { clearTimeout(entry.tout); }
				node.topics.delete(t);
			}
		}
		node.status(stat(node));
	});
}

function processMessageQueue(msgInfo) {
	if (msgInfo) {
		// A new message has arrived - add it to the message queue
		this.pendingMessages.push(msgInfo);
		if (this.activeMessagePromise !== null) {
			// The node is currently processing a message, so do nothing
			// more with this message
			return;
		}
	}
	if (this.pendingMessages.length === 0) {
		// There are no more messages to process, clear the active flag
		// and return
		this.activeMessagePromise = null;
		return;
	}

	// There are more messages to process. Get the next message and
	// start processing it. Recurse back in to check for any more
	let nextMsgInfo = this.pendingMessages.shift();
	this.activeMessagePromise = this.processMessage(nextMsgInfo)
		.then(msgInfo => this.processMessageQueue(msgInfo))
		.catch((err) => {
			nextMsgInfo.done(err);
			return this.processMessageQueue();
		});
}

function processMessage(msgInfo) {
	let msg = msgInfo.msg;
	var topic = RED.util.getMessageProperty(msg,this.topic) || "_none";
	var promise;
	var delayDuration = this.duration;
	if (this.overrideDelay && msg.hasOwnProperty("delay") && !isNaN(parseFloat(msg.delay))) {
		delayDuration = parseFloat(msg.delay);
	}
	if (this.bytopic === "all") { topic = "_none"; }
	if (!this.topics.has(topic)) { this.topics.set(topic, {}); }
	if (msg.hasOwnProperty("reset") || ((this.reset !== '') && msg.hasOwnProperty("payload") && (msg.payload !== null) && msg.payload.toString && (msg.payload.toString() == this.reset)) ) {
		if (this.loop === true) { clearInterval(this.topics.get(topic).tout); }
		else { clearTimeout(this.topics.get(topic).tout); }
		this.topics.delete(topic);
		this.status(stat(this));
	}
	else {
		if (this.op2type === "payl") { this.npay.set(topic, RED.util.cloneMessage(msg)); }
		if (((!this.topics.get(topic).tout) && (this.topics.get(topic).tout !== 0)) || (this.loop === true)) {
			promise = Promise.resolve();
			if (this.op2type === "pay") { this.topics.get(topic).m2 = RED.util.cloneMessage(msg.payload); }
			else if (this.op2Templated) { this.topics.get(topic).m2 = mustache.render(this.op2,msg); }
			else if ((this.op2type !== "nul") && (this.op2type !== "payl")) {		// "payl" sends the latest message, so there is no __op2
				this.topics.get(topic).m2 = this.__op2();
/*
				promise = new Promise((resolve,reject) => {
					RED.util.evaluateNodeProperty(node.op2,node.op2type,node,msg,(err,value) => {
						if (err) {
							reject(err);
						} else {
							node.topics[topic].m2 = value;
							resolve();
						}
					});
				});
*/
			}

			return promise.then(() => {
				promise = Promise.resolve();
				if (this.op1type === "pay") { }
				else if (this.op1Templated) { msg.payload = mustache.render(this.op1,msg); }
				else if (this.op1type !== "nul") {
					msg.payload = this.__op1();
/*
					promise = new Promise((resolve,reject) => {
						RED.util.evaluateNodeProperty(node.op1,node.op1type,node,msg,(err,value) => {
							if (err) {
								reject(err);
							} else {
								msg.payload = value;
								resolve();
							}
						});
					});
*/
				}
				return promise.then(() => {
					if (delayDuration === 0) { this.topics.get(topic).tout = 0; }
					else if (this.loop === true) {
						/* istanbul ignore else  */
						if (this.topics.get(topic).tout) { clearInterval(this.topics.get(topic).tout); }
						/* istanbul ignore else  */
						if (this.op1type !== "nul") {
							var msg2 = RED.util.cloneMessage(msg);
							this.topics.get(topic).tout = setInterval(() => {
								if (this.op1type === "date") { msg2.payload = Date.now(); }
								msgInfo.send(RED.util.cloneMessage(msg2));
							}, delayDuration);
						}
					}
					else {
						if (!this.topics.get(topic).tout) {
							this.topics.get(topic).tout = setTimeout(() => {
								var msg2 = null;
								if (this.op2type !== "nul") {
									msg2 = RED.util.cloneMessage(msg);
									if (this.op2type === "flow" || this.op2type === "global" || this.op2type === "date") {
										this.topics.get(topic).m2 = this.__op2();
/*
										promise = new Promise((resolve,reject) => {
											RED.util.evaluateNodeProperty(node.op2,node.op2type,node,msg,(err,value) => {
												if (err) {
													reject(err);
												} else {
													node.topics[topic].m2 = value;
													resolve();
												}
											});
										});
*/
									}
									try {
										if (this.op2type === "payl") {
											if (this.second === true) { msgInfo.send([null,this.npay.get(topic)]); }
											else { msgInfo.send(this.npay.get(topic)); }
											this.npay.delete(topic);
										}
										else {
											msg2.payload = this.topics.get(topic).m2;
											if (this.second === true) { msgInfo.send([null,msg2]); }
											else { msgInfo.send(msg2); }
										}
										this.topics.delete(topic);
										this.status(stat(this));
									}
									catch (err) {
										this.error(err);
									}
								} else {
									this.topics.delete(topic);
									this.status(stat(this));
								}

							}, delayDuration);
						}
					}
					msgInfo.done();
					this.status(stat(this));
					if (this.op1type !== "nul") { msgInfo.send(RED.util.cloneMessage(msg)); }
				});
			});
		}
		else if ((this.extend === "true" || this.extend === true) && (delayDuration > 0)) {
			/* istanbul ignore else  */
			if (this.op2type === "payl") { this.topics.get(topic).m2 = RED.util.cloneMessage(msg.payload); }
			/* istanbul ignore else  */
			if (this.topics.get(topic).tout) { clearTimeout(this.topics.get(topic).tout); }
			this.topics.get(topic).tout = setTimeout(() => {
				var msg2 = null;

				if (this.op2type !== "nul") {
					if (this.op2type === "flow" || this.op2type === "global") {
						this.topics.get(topic).m2 = this.__op2();
/*
						promise = new Promise((resolve,reject) => {
							RED.util.evaluateNodeProperty(node.op2,node.op2type,node,msg,(err,value) => {
								if (err) {
									reject(err);
								} else {
										node.topics[topic].m2 = value;
										resolve();
									}
								});
							});
*/
						}
					}
					try {
						if (this.op2type !== "nul") {
							if (this.topics.has(topic)) {
								msg2 = RED.util.cloneMessage(msg);
								msg2.payload = this.topics.get(topic).m2;
							}
						}
						this.topics.delete(topic);
						this.status(stat(this));
						if (this.second === true) { msgInfo.send([null,msg2]); }
						else { msgInfo.send(msg2); }
					}
					catch(err) {
						this.error(err);
					}
				}, delayDuration);
			}
			// else {
			//     if (node.op2type === "payl") {node.topics[topic].m2 = RED.util.cloneMessage(msg.payload); }
			// }
		}
		msgInfo.done();
		return Promise.resolve();
	}

function stat(node) {
	var l = node.topics.size;
	if (l === 0) { return {} }
	else if (l === 1) { return {fill:"blue",shape:"dot"} }
	else return {fill:"blue",shape:"dot",text:l};
}


RED.nodes.registerType("trigger",TriggerNode);

