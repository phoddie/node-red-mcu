---
editLink: false
pageClass: reference-tables
---

<!-- Generated from nodes/mcu/resources/database.json by docs/.vitepress/hardware.js. Do not edit. -->

# Boards

These 39 boards have sensors or a real-time clock built in. The [Sensor](../nodes/sensors.md#sensor) and [Clock](../nodes/clock.md) nodes know how each is connected, so there are no pins to configure.

This is not the full list of boards that run Node-RED MCU Edition. See [Microcontrollers](./index.md) for that.

The platform is the value to give as the build target.

## ESP32

| Board | Platform | Sensors | Clock |
| :--- | :--- | :--- | :--- |
| [ESP32-2424S012C](https://moddable.com/documentation/devices/esp32) | `esp32/c3_touch_1_28` | [CST816](./sensors.md#cst816) |  |
| [ESP32-C3-DevKit-RUST-1](https://moddable.com/documentation/devices/esp32) | `esp32/c3_devkit_rust` | [ICM42670P](./sensors.md#icm42670p), [SHTC3](./sensors.md#shtc3) |  |
| [Lilygo T Camera Plus S3](https://moddable.com/documentation/devices/esp32) | `esp32/lilygo_t_camera_plus_s3` | [CST816](./sensors.md#cst816) |  |
| [M5Atom Matrix](https://moddable.com/documentation/devices/esp32) | `esp32/m5atom_matrix` | [MPU6886](./sensors.md#mpu6886) |  |
| [M5Atom S3](https://moddable.com/documentation/devices/esp32) | `esp32/m5atom_s3` | [MPU6886](./sensors.md#mpu6886) |  |
| [M5Atom S3R](https://moddable.com/documentation/devices/esp32) | `esp32/m5atom_s3r` | [BMI270](./sensors.md#bmi270) |  |
| [M5Atom S3R Camera](https://moddable.com/documentation/devices/esp32) | `esp32/m5atom_s3r_cam` | [BMI270](./sensors.md#bmi270) |  |
| [M5Atom S3R Camera Kit M12](https://moddable.com/documentation/devices/esp32) | `esp32/m5atom_s3r_m12` | [BMI270](./sensors.md#bmi270) |  |
| [M5Core Ink](https://moddable.com/documentation/devices/m5core_ink) | `esp32/m5core_ink` |  | PCF8563 |
| [M5Dial](https://moddable.com/documentation/devices/esp32) | `esp32/m5dial` | [FT6x06](./sensors.md#ft6x06) | BM8563 |
| [M5Paper](https://moddable.com/documentation/devices/m5paper) | `esp32/m5paper` | [SHT3x](./sensors.md#sht3x), [GT911](./sensors.md#gt911) | PCF8563 |
| [M5Stack Core2](https://moddable.com/documentation/devices/esp32) | `esp32/m5stack_core2` | [MPU6886](./sensors.md#mpu6886), [FT6x06](./sensors.md#ft6x06) | BM8563 |
| [M5Stack CoreS3](https://moddable.com/documentation/devices/esp32) | `esp32/m5stack_cores3` | [BMI270](./sensors.md#bmi270), [FT6x06](./sensors.md#ft6x06) | BM8563 |
| [M5Stack Fire](https://moddable.com/documentation/devices/esp32) | `esp32/m5stack_fire` | [MPU6050](./sensors.md#mpu6050), [MAG3110](./sensors.md#mag3110) |  |
| [M5StickC](https://moddable.com/documentation/devices/esp32) | `esp32/m5stick_c` | [MPU6886](./sensors.md#mpu6886) | BM8563 |
| [M5StickC PLUS](https://moddable.com/documentation/devices/esp32) | `esp32/m5stick_cplus` | [MPU6886](./sensors.md#mpu6886) | BM8563 |
| [M5StickS3](https://moddable.com/documentation/devices/esp32) | `esp32/m5stick_s3` | [BMI270](./sensors.md#bmi270) |  |
| [Moddable Display 2](https://moddable.com/documentation/devices/moddable-display) | `esp32/moddable_display_2` | [FT6x06](./sensors.md#ft6x06) |  |
| [Moddable Display 6](https://moddable.com/documentation/devices/moddable-display) | `esp32/moddable_display_6` | [GT911](./sensors.md#gt911) |  |
| [Moddable Six](https://moddable.com/documentation/devices/moddable-six) | `esp32/moddable_six` | [GT911](./sensors.md#gt911) |  |
| [Moddable Two](https://moddable.com/documentation/devices/moddable-two) | `esp32/moddable_two` | [FT6x06](./sensors.md#ft6x06) |  |
| [Moddable Two (I/O)](https://moddable.com/documentation/devices/moddable-two) | `esp32/moddable_two_io` | [FT6x06](./sensors.md#ft6x06) |  |
| [Waveshare ESP32-P4-WIFI6-Touch-LCD-3.5](https://moddable.com/documentation/devices/esp32) | `esp32/ws_esp32p4_wifi_3_5` | [FT6x36](./sensors.md#ft6x36) |  |
| [Waveshare ESP32-S3-LCD-1.3](https://moddable.com/documentation/devices/esp32) | `esp32/ws_esp32s3_1_3` | [QMI8658](./sensors.md#qmi8658) |  |
| [Waveshare ESP32-S3-Touch-AMOLED-1.75](https://moddable.com/documentation/devices/esp32) | `esp32/waveshare_amoled_175` | [QMI8658](./sensors.md#qmi8658), [CST9217](./sensors.md#cst9217) | PCF85063 |
| [Waveshare ESP32-S3-Touch-AMOLED-2.06](https://moddable.com/documentation/devices/esp32) | `esp32/waveshare_amoled_206` | [QMI8658](./sensors.md#qmi8658), [FT3168](./sensors.md#ft3168) | PCF85063 |
| [Waveshare ESP32-S3-Touch-LCD-1.69](https://moddable.com/documentation/devices/esp32) | `esp32/ws_esp32s3_touch_1_69` | [QMI8658](./sensors.md#qmi8658), [CST816](./sensors.md#cst816) | PCF85063 |

## ESP8266

| Board | Platform | Sensors | Clock |
| :--- | :--- | :--- | :--- |
| [Moddable Display 1](https://moddable.com/documentation/devices/moddable-display) | `esp/moddable_display_1` | [FT6x06](./sensors.md#ft6x06) |  |
| [Moddable One](https://moddable.com/documentation/devices/moddable-one) | `esp/moddable_one` | [FT6x06](./sensors.md#ft6x06) |  |

## Gecko Series 2

| Board | Platform | Sensors | Clock |
| :--- | :--- | :--- | :--- |
| [xG26 Dev Kit](https://moddable.com/documentation/devices/gecko2/gecko2) | `gecko2/xg26` | ICM40627, [VEML6035](./sensors.md#veml6035), [BMP384](./sensors.md#bmp384), [SI7020](./sensors.md#si7020), [SI7210](./sensors.md#si7210) |  |
| [XIAO MG24 Sense with Round Display](https://moddable.com/documentation/devices/gecko2/gecko2) | `gecko2/xiao_mg24_round_128` | [CHSC6X](./sensors.md#chsc6x) | PCF8563 |

## nRF52

| Board | Platform | Sensors | Clock |
| :--- | :--- | :--- | :--- |
| [Moddable Four](https://moddable.com/documentation/devices/moddable-four) | `nrf52/moddable_four` | [LIS3DH](./sensors.md#lis3dh) |  |

## Raspberry Pi Pico

| Board | Platform | Sensors | Clock |
| :--- | :--- | :--- | :--- |
| [Waveshare RP2040 LCD 1.28](https://moddable.com/documentation/devices/pico) | `pico/ws_round` | [QMI8658](./sensors.md#qmi8658) |  |
| [Waveshare RP2040 Touch LCD 1.28](https://moddable.com/documentation/devices/pico) | `pico/ws_round_touch` | [QMI8658](./sensors.md#qmi8658), [CST816](./sensors.md#cst816) |  |
| [Waveshare RP2350 Touch LCD 1.28](https://moddable.com/documentation/devices/pico) | `pico/ws_rp2350_touch_1_28` | [QMI8658](./sensors.md#qmi8658), [CST816S](./sensors.md#cst816s) |  |
| [Waveshare RP2350 Touch LCD 1.69](https://moddable.com/documentation/devices/pico) | `pico/ws_rp2350_touch_1_69` | [QMI8658](./sensors.md#qmi8658), [CST816S](./sensors.md#cst816s) | PCF85063 |
| [Waveshare RP2350 Touch LCD 2.0](https://moddable.com/documentation/devices/pico) | `pico/ws_rp2350_touch_2` | [QMI8658](./sensors.md#qmi8658), [CST816S](./sensors.md#cst816s) |  |
| [Waveshare RP2350 Touch LCD 2.8](https://moddable.com/documentation/devices/pico) | `pico/ws_rp2350_touch_2_8` | [QMI8658](./sensors.md#qmi8658), [CST328](./sensors.md#cst328) | PCF85063 |
| [Waveshare RP2350 Touch LCD 3.5](https://moddable.com/documentation/devices/pico) | `pico/ws_rp2350_touch_3_5` | [QMI8658](./sensors.md#qmi8658), [FT6x36](./sensors.md#ft6x36) | PCF85063 |

