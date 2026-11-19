module.exports = function(RED) {
	function SerialPortNode(config) {
		RED.nodes.createNode(this, config);
	}
	RED.nodes.registerType("mcu_serial_port", SerialPortNode);
	for (const type of ["mcu_serial_in", "mcu_serial_out", "mcu_serial_request", "mcu_serial_control"]) {
		RED.nodes.registerType(type, function (config) {
			RED.nodes.createNode(this, config);
		});
	}
}
