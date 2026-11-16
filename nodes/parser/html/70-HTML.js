/*
	based on Node-RED 5.0.9
	modified to work with nodered2mcu: imports cheerio 1.2.0 (htmlparser2) instead of requiring cheerio 1.0.0-rc.10 (parse5)
*/

import cheerio from "@cheeriojs/cheerio";

    function CheerioNode(n) {
        RED.nodes.createNode(this,n);
        this.property = n.property||"payload";
        this.outproperty = n.outproperty||this.property||"payload";
        this.tag = n.tag;
        this.ret = n.ret || "html";
        this.as = n.as || "single";
        this.chr = n.chr || "_";
        var node = this;
        this.on("input", function(msg,send,done) {
            var value = RED.util.getMessageProperty(msg,node.property);
            if (value !== undefined) {
                var tag = node.tag;
                if (msg.hasOwnProperty("select")) { tag = node.tag || msg.select; }
                try {
                    var $ = cheerio.load(value);
                    var pay = [];
                    var count = 0;
                    $(tag).each(function() {
                        count++;
                    });
                    var index = 0;
                    $(tag).each(function() {
                        if (node.as === "multi") {
                            var pay2 = null;
                            if (node.ret === "html") { pay2 = cheerio.load($(this).html().trim(),null,false).xml(); }
                            if (node.ret === "text") { pay2 = $(this).text(); }
                            if (node.ret === "attr") {
                                pay2 = Object.assign({},this.attribs);
                            }
                            if (node.ret === "compl") {
                                var bse = {}
                                bse[node.chr] = $(this).html().trim()
                                pay2 = Object.assign(bse, this.attribs);
                            }
                            //if (node.ret === "val")  { pay2 = $(this).val(); }
                            /* istanbul ignore else */
                            if (pay2) {
                                var new_msg = RED.util.cloneMessage(msg);
                                RED.util.setMessageProperty(new_msg,node.outproperty,pay2);
                                new_msg.parts = {
                                    id: msg._msgid,
                                    index: index,
                                    count: count,
                                    type: "string",
                                    ch: ""
                                };
                                send(new_msg);
                            }
                        }
                        if (node.as === "single") {
                            if (node.ret === "html") { pay.push( cheerio.load($(this).html().trim(),null,false).xml() ); }
                            if (node.ret === "text") { pay.push( $(this).text() ); }
                            if (node.ret === "attr") {
                                var attribs = Object.assign({},this.attribs);
                                pay.push( attribs );
                            }
                            if (node.ret === "compl") {
                                var bse = {}
                                bse[node.chr] = $(this).html().trim()
                                pay.push( Object.assign(bse, this.attribs) )
                            }
                            //if (node.ret === "val")  { pay.push( $(this).val() ); }
                        }
                        index++;
                    });
                    if (node.as === "single") {  // Always return an array - even if blank
                        RED.util.setMessageProperty(msg,node.outproperty,pay);
                        send(msg);
                    }
                    done();
                }
                catch (error) {
                    done(error.message);
                }
            }
            else { send(msg); done(); } // If no payload - just pass it on.
        });
    }
    RED.nodes.registerType("html",CheerioNode);
