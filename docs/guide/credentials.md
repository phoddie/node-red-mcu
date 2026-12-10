# Credentials

Some nodes contain credentials such as a user name and password. Node-RED stores [credentials](https://nodered.org/docs/creating-nodes/credentials) separately from the flows in a file named `flows_cred.json`. The credentials file is encrypted with a key stored locally. In addition, Node-RED does not include credentials when exporting flows. All of this is done to prevent accidental sharing of credentials.

## With the MCU Plugin

The MCU plugin adds the credentials to the build automatically. There is nothing to do.

## From the Command Line

Credentials are not available to Node-RED MCU Edition when flows are exported. The `nodered2mcu` tool provides a solution. If a `flows_cred_mcu.json` file is in the same directory as the `flows.json` file processed by `nodered2mcu`, the credentials are merged back into the flows. In the following, the object on the `"8b6e5226cefdb00e"` property is merged into the node with ID `8b6e5226cefdb00e` in `flows.json`.

```json
{
	"credentials": {
		"8b6e5226cefdb00e": {
			"user": "rw",
			"password": "readwrite"
		}
	}
}
```

> **Note**: `flows_cred_mcu.json` is not encrypted. Keep it out of source control.

## On the MCU

Credentials are part of the firmware installed on the MCU. They are not encrypted there. This is an area for further work.
