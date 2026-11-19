# OTA Update

Install firmware updates. There are three modes of operation:

- **Pull**. MCU downloads firmware update using HTTP GET.
- **Push**. MCU receives firmware update through an HTTP PUT.
- **Messages**. MCU receives firmware update in messages from other nodes, for example a file read from an SD card or data received over Bluetooth LE.

This node runs on an MCU using [Node-RED MCU Edition](https://github.com/phoddie/node-red-mcu).

## Preparing an OTA Update
The OTA Update node is currently implemented for MCUs in the ESP32 family, and for Zephyr boards with flash partitions for the MCUboot bootloader.

On ESP32, the OTA update file is an ESP-IDF binary firmware image file. The Moddable SDK build outputs this file as part of every build, as it is the file used to flash the firmware image during development.

The path of the binary firmware image is based on the project name, platform/subplatform, and build type. For a release build of node-red-mcu for Moddable Two (`esp32/moddable_two`), the firmware image is at `$MODDABLE/build/bin/esp32/moddable_two/release/node-red-mcu/xs_esp32.bin`.

On Zephyr, the OTA update file is the signed MCUboot image, `zephyr.signed.bin`. It is in the `build/app/zephyr` directory of the project's build directory, for example `$MODDABLE/build/tmp/zephyr/adafruit_feather_esp32s3_tft/release/node-red-mcu/build/app/zephyr/zephyr.signed.bin`. A project that includes the OTA Update node is built with MCUboot. See the Moddable SDK's Zephyr documentation for details.

When using the MCU plug-in to build, the project name is randomly generated, which would normally make it difficult to locate. Fortunately, the MCU plug-in log its working directory, which ends with the generated name (here it is `lyfr1bexk5`):

```
Working directory: /Users/username/.node-red/mcu-plugin-cache/lyfr1bexk5
```

## Pull mode
In Pull mode, the MCU downloads the firmware update using HTTP GET.

### Inputs

: url (string) :  URL of firmware image to download and install

### Outputs

: payload (string) :  On successful completion of OTA update, `"ota pull"`.

## Push mode
In Push mode, the MCU receives the firmware update through an HTTP PUT.

The `Push Endpoint` property in the Node-RED Editor is the HTTP endpoint to upload OTA updates to the MCU. Push mode is **disabled** by default. Set the upload path on the URL property to enable Push mode. 

### Inputs

None

### Outputs

: payload (string) :  On successful completion of OTA update, `"ota push"`.

## Messages mode
In Messages mode, the MCU receives the firmware update in messages, so an update may come from any source.

### Inputs

: topic (string) : `"begin"` begins an update, replacing any update in progress. `"end"` completes the update. `"cancel"` cancels it.
: byteLength (number) : With `"begin"`, the size of the update in bytes, if known. The update completes when this many bytes have been received, without an `"end"` message.
: partition (string) : With `"begin"`, the flash partition to update. Optional, defaults to `"nextota"`.
: mode (string) : With `"begin"`, `"a"` to append each message's data (the default) or `"w"` to write each at `msg.offset`.
: payload (Buffer) : A message with no topic writes its payload to the update.
: offset (number) : In mode `"w"`, the byte offset to write the payload.
: parts (object) : A message sequence, such as the File In node's "a msg per chunk" output, is applied directly: the first part (`index` 0) begins the update, and the last (`index` one less than `count`) completes it.

### Outputs

: payload (string) :  On successful completion of OTA update, `"ota message"`.

A File In node set to output "a msg per chunk" may be wired directly to the OTA Update node to install a firmware image from a file.

If writing or completing the update fails, for example because the image is invalid, the error is reported once and the rest of the update's messages are ignored. Messages are also ignored when no update from messages is in progress.

## HTTP
The HTTP option enables Pull and Push modes. They require a network. Turn off HTTP when the update comes only from messages, so the project does not include networking.

## Restart after OTA
The updated firmware begins running after the MCU is restarted. The OTA Update node does not automatically restart after a successful OTA install to allow flows to perform a graceful shutdown. Flows may use the [MCU restart node](https://flows.nodered.org/node/@moddable-node-red/mcu_restart) to reboot the microcontroller.

## Monitoring OTA progress
When an OTA update has successfully been installed, `Complete` nodes are triggered.

If an OTA update fails, `Error` nodes are triggered.

`Status` nodes are triggered during the installation of an OTA update to report progress.

## Testing Push mode
The `curl` command line tool may be used to push an OTA update to the microcontroller. Here's an example:

```
curl http://192.0.1.45/ota/firmware -X PUT -H "Content-Type: application/octet-stream" --data-binary '@xs_esp32.bin'
```

Note that this example assumes the current directory contains the firmware image in a file named `xs_esp32.bin`, that the microcontroller is reachable at IP address `192.0.1.45`, and that the OTA Node is configured with a Push Endpoint of `ota/firmware`. You will need to adjust these for your configuration.

## Push or Pull?
There are good reasons to choose Push or Pull mode for OTA updates in your project. Some projects might even use both. Here are some considerations to help guide your choice.

- Push mode is the simplest to integrate: add an OTA Update node, set the URL endpoint for receiving and upload, and connect the OTA Update node to an MCU Restart node.
- Push mode is convenient for quickly deploying updates to an MCU. Just run `curl` to upload new firmware to the device.
- Push mode opens the MCU for full firmware updates by anyone that can connect to its IP address. If that's a local network address and everyone on the network is trusted, that may be fine. If not, it may be a security risk.
- Pull mode takes a bit more work to integrate into to a flow. In addition to the OTA Update and MCU Restart nodes, the flow needs a trigger to begin the OTA download. That trigger can come from any other Node-RED node in the flow. That might be an MQTT message received on an OTA topic, the push of a physical button on the device, the press of an on-screen button using the Node-RED Dashboard, or an HTTP POST with the URL of the OTA update. There's a lot of flexibility to decide how to trigger the OTA update.
- Pull mode gives complete control over when the OTA is initiated, which allows the device to choose a non-disruptive time to apply the update. By contrast, the timing of Push mode updates is whenever the upload begins.
- Pull mode works best for updating fleets of MCUs. A single message published to an MQTT OTA topic monitored by thousands of devices will update all of them.