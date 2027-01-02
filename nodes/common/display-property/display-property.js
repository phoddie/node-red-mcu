/*
	based on node-red-contrib-display-property 1.1.0 (MIT license, see LICENSE)
	modified to work with nodered2mcu:
		- no CommonJS module wrapper
		- the configured property is read by the getter nodered2mcu generates (config.getter)
		- msg.property, known only at run time, is read by RED.util.getMessageProperty
*/

    function asBoolean(value) {
        return value === true ||
            value === 1 ||
            value === "1" ||
            value === "true";
    }

    function normaliseProperty(property) {
        if (typeof property !== "string" || property.trim() === "") {
            return "payload";
        }

        property = property.trim();

        // Backward compatibility with configurations from version 1.0.x.
        if (property.startsWith("msg.")) {
            property = property.slice(4);
        }

        return property;
    }

    function statusToString(value) {
        try {
            const result = JSON.stringify(value);
            return result === undefined ? String(value) : result;
        } catch (err) {
            return String(value);
        }
    }

    function DisplayPropertyNode(config) {
        RED.nodes.createNode(this, config);

        const node = this;
        const getter = config.getter;
        const showDate = asBoolean(config.showDate);
        const showTime = asBoolean(config.showTime);

        node.on("input", function (msg, send, done) {
            // Fallback keeps the node compatible with older Node-RED runtimes.
            send = send || function () {
                node.send.apply(node, arguments);
            };

            try {
                let property;
                let status = "property does not exist";
                let dateTime = "";

                const date = new Date();

                if (showDate) {
                    const day = String(date.getDate()).padStart(2, "0");
                    const month = String(date.getMonth() + 1).padStart(2, "0");
                    const year = date.getFullYear();

                    dateTime = `${year}-${month}-${day}`;
                }

                if (showTime) {
                    const hour = String(date.getHours()).padStart(2, "0");
                    const minute = String(date.getMinutes()).padStart(2, "0");
                    const second = String(date.getSeconds()).padStart(2, "0");

                    if (dateTime !== "") {
                        dateTime += " ";
                    }

                    dateTime += `${hour}:${minute}:${second}`;
                }

                if (dateTime !== "") {
                    dateTime += ": ";
                }

                // msg.property overrides the configured property for this
                // message only. Invalid values are ignored.
                if (
                    Object.prototype.hasOwnProperty.call(msg, "property") &&
                    typeof msg.property === "string" &&
                    msg.property.trim() !== ""
                ) {
                    property = normaliseProperty(msg.property);
                }

                const value = (undefined === property) ? getter(msg) : RED.util.getMessageProperty(msg, property);

                if (value !== undefined) {
                    status = value;
                }

                node.status({
                    shape: "dot",
                    fill: "grey",
                    text: dateTime + statusToString(status)
                });

                // Pass the original message object through unchanged.
                send(msg);

                if (done) {
                    done();
                }
            } catch (err) {
                if (done) {
                    done(err);
                } else {
                    node.error(err, msg);
                }
            }
        });
    }

    RED.nodes.registerType("display property", DisplayPropertyNode);
