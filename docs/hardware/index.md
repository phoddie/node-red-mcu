# Microcontrollers

Node-RED MCU Edition runs where the Moddable SDK does. The Moddable SDK documentation for each MCU family has setup instructions and the list of supported boards.

| MCU | Boards | Notes |
| :--- | :--- | :--- |
| ESP32 | [Using the Moddable SDK with ESP32](https://moddable.com/documentation/devices/esp32) | ESP32, ESP32-S2, ESP32-S3, ESP32-C3, ESP32-C5, ESP32-C6, ESP32-H2, and ESP32-P4 |
| ESP8266 | [Using the Moddable SDK with ESP8266](https://moddable.com/documentation/devices/esp8266) | Quite constrained, with about 45&nbsp;KB of RAM. Suitable for small flows |
| Raspberry Pi Pico | [Using the Moddable SDK with Pico](https://moddable.com/documentation/devices/pico) | RP2040 and RP2350 |
| nRF52 | [Using the Moddable SDK with nRF52](https://moddable.com/documentation/devices/nrf52) | nRF52840 from Nordic |
| Gecko Series 2 | | Silicon Labs |
| Zephyr | [Using the Moddable SDK with Zephyr](https://moddable.com/documentation/devices/zephyr) | Boards supported by the Zephyr Project, from many silicon vendors |
| Simulator | [Simulator](https://moddable.com/documentation/tools/tools#simulator) | macOS and Linux. No hardware needed |

The name of a board on these pages, e.g. `esp32/moddable_six`, is the platform to build for.

## What Is Available Where

Flows that use only the core nodes run on every MCU with enough memory. Some features depend on the MCU.

| Feature | Available on |
| :--- | :--- |
| UDP multicast | ESP32, ESP8266, Raspberry Pi Pico, Zephyr, and the macOS simulator |
| Bluetooth LE nodes | ESP32 family, Zephyr, Gecko Series 2, and macOS |
| Serial over Bluetooth LE | As a central, same as the Bluetooth LE nodes. As a peripheral, ESP32 family, Gecko Series 2, and macOS |
| OTA Update | ESP32 family, Zephyr boards with MCUboot, ESP8266, and Gecko Series 2 |
| Neopixels | ESP32 family and Raspberry Pi Pico |
| DS18B20 (OneWire) | ESP8266 and ESP32 |
| Dashboard | Boards with a display and touch input. Gauge and Chart nodes on the ESP32 family |

## Built-In Hardware

Many boards have sensors and a real-time clock built in. The Sensor and Clock nodes know about them.

- [Boards](./boards.md) lists the boards with built-in sensors and clocks
- [Sensors](./sensors.md) lists the sensors with drivers
- [Clocks](./clocks.md) lists the real-time clocks with drivers

## Memory

The memory available to flows depends on the MCU and the board. Flows that need more can change it. See [Memory](../guide/memory.md).
