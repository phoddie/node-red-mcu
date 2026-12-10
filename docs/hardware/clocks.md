---
editLink: false
pageClass: reference-tables
---

<!-- Generated from nodes/mcu/resources/database.json by docs/.vitepress/hardware.js. Do not edit. -->

# Clocks

The [Clock node](../nodes/clock.md) has built-in support for these 8 real-time clocks. Select a clock in the node's property sheet and the build includes its driver.

The Clock node works with any driver that follows the [ECMA-419 Real-Time Clock Class Pattern](https://419.ecma-international.org/#real-time-clock-class-pattern).

| Clock | Manufacturer | Connection | Driver |
| :--- | :--- | :--- | :--- |
| <a id="bm8563"></a>BM8563 | GATEMODE | I²C 0x51 | [bm8563](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/bm8563) |
| <a id="ds1307"></a>[DS1307](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/real-time-clocks/MaximIntegrated-DS1307.md) | Maxim Integrated | I²C 0x68 | [ds1307](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/ds1307) |
| <a id="ds3231"></a>[DS3231](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/real-time-clocks/MaximIntegrated-DS3231.md) | Maxim Integrated | I²C 0x68 | [ds3231](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/ds3231) |
| <a id="mcp7940"></a>[MCP7940](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/real-time-clocks/Microchip-MCP7940.md) | Microchip | I²C 0x6F | [mcp7940](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/mcp7940) |
| <a id="pcf85063"></a>PCF85063 | NXP | I²C 0x51<br>Optional interrupt | [pcf85063](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/pcf85063) |
| <a id="pcf8523"></a>[PCF8523](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/real-time-clocks/NXP-PCF8523.md) | NXP Semiconductors | I²C 0x68 | [pcf8523](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/pcf8523) |
| <a id="pcf8563"></a>[PCF8563](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/real-time-clocks/NXP-PCF8563.md) | NXP Semiconductors | I²C 0x51<br>Optional interrupt | [pcf8563](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/pcf8563) |
| <a id="rv3028"></a>[RV3028](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/real-time-clocks/MicroCrystal-RV3028.md) | Micro Crystal | I²C 0x52 | [rv3028](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/peripherals/rv3028) |

## Built In to Boards

These clocks are built in to [boards](./boards.md). The Clock node knows how each is connected.

| Clock | Boards |
| :--- | :--- |
| [BM8563](#bm8563) | M5Dial, M5Stack Core2, M5Stack CoreS3, M5StickC, M5StickC PLUS |
| [PCF85063](#pcf85063) | Waveshare ESP32-S3-Touch-AMOLED-1.75, Waveshare ESP32-S3-Touch-AMOLED-2.06, Waveshare ESP32-S3-Touch-LCD-1.69, Waveshare RP2350 Touch LCD 1.69, Waveshare RP2350 Touch LCD 2.8, Waveshare RP2350 Touch LCD 3.5 |
| [PCF8563](#pcf8563) | M5Core Ink, M5Paper, XIAO MG24 Sense with Round Display |
