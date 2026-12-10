// Preload (node -r) so node-red-node-serialport can use pseudo-terminals on macOS.
// @serialport/bindings-cpp waits for a port to be readable or writable with kqueue (uv_poll), which does not report
// pseudo-terminals on macOS, so reads stall. This retries after 1 ms instead. Only how the binding waits changes.
//	SERIAL_MODULES: the node_modules directory with @serialport/bindings-cpp
const path = require("path");
const {DarwinBinding} = require(path.join(process.env.SERIAL_MODULES, "@serialport/bindings-cpp"));
const open = DarwinBinding.open;
DarwinBinding.open = async function (options) {
	const port = await open.call(this, options);
	const once = port.poller.once.bind(port.poller);
	port.poller.once = (event, callback) => (("readable" === event) || ("writable" === event)) ? setTimeout(callback, 1) : once(event, callback);
	return port;
};
