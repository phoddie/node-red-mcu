---
editLink: false
pageClass: reference-tables
---

<!-- Generated from nodes/mcu/resources/database.json by docs/.vitepress/hardware.js. Do not edit. -->

# Sensors

The [Sensor node](../nodes/sensors.md#sensor) has built-in support for these 54 sensors. Select a sensor in the node's property sheet and the build includes its driver.

The Sensor node works with any driver that follows the [ECMA-419 Sensor Class Pattern](https://419.ecma-international.org/#sensor-class-pattern). The Moddable SDK guide [Implementing ECMA-419 Modules](https://moddable.com/guides/implement419/index) explains how to write one.

## By Type

| Type | Sensors |
| :--- | :--- |
| Accelerometer | [BMI270](#bmi270), [ICM42670P](#icm42670p), [LIS3DH](#lis3dh), [MPU6050](#mpu6050), [MPU6886](#mpu6886), [MPU9250](#mpu9250), [QMI8658](#qmi8658), [SH200Q](#sh200q) |
| Ambient light | [APDS-9301](#apds-9301), [APDS-9960](#apds-9960), [LTR553ALS](#ltr553als), [VEML6035](#veml6035), [VL6180](#vl6180) |
| Barometer | [BME280](#bme280), [BME68x](#bme68x), [BMP180](#bmp180), [BMP280](#bmp280), [BMP384](#bmp384) |
| Carbon dioxide | [CCS811](#ccs811) |
| Energy | [PZEM-004T](#pzem-004t) |
| Gesture | [APDS-9960](#apds-9960), [PAJ7620U2](#paj7620u2) |
| Gyroscope | [BMI270](#bmi270), [ICM42670P](#icm42670p), [L3GD20](#l3gd20), [MPU6050](#mpu6050), [MPU6886](#mpu6886), [MPU9250](#mpu9250), [QMI8658](#qmi8658), [SH200Q](#sh200q) |
| Humidity | [AHT10](#aht10), [AM2320](#am2320), [BME280](#bme280), [BME68x](#bme68x), [HTU21D](#htu21d), [SHT3x](#sht3x), [SHTC3](#shtc3), [SI7020](#si7020) |
| Magnetometer | [AK8963](#ak8963), [BMI270](#bmi270), [HMC5883](#hmc5883), [MAG3110](#mag3110), [SI7210](#si7210) |
| Oxygen | [SEN0322](#sen0322) |
| Proximity | [APDS-9960](#apds-9960), [HC-SR04](#hc-sr04), [LTR553ALS](#ltr553als), [URM09](#urm09), [VL6180](#vl6180) |
| Soil moisture | [Capacitive Moisture Sensor](#capacitive-moisture-sensor), [Zio Qwiic Soil Moisture Sensor](#zio-qwiic-soil-moisture-sensor) |
| Switch | [TTP223](#ttp223) |
| Temperature | [AHT10](#aht10), [AM2320](#am2320), [AMG88xx](#amg88xx), [BME280](#bme280), [BME68x](#bme68x), [BMP180](#bmp180), [BMP280](#bmp280), [BMP384](#bmp384), [HTU21D](#htu21d), [LM75B](#lm75b), [MLX90614](#mlx90614), [NTC Thermistor](#ntc-thermistor), [SHT3x](#sht3x), [SHTC3](#shtc3), [SI7020](#si7020), [TMP102](#tmp102), [TMP117](#tmp117), [URM09](#urm09) |
| Touch | [CHSC6X](#chsc6x), [CST328](#cst328), [CST816](#cst816), [CST816S](#cst816s), [CST9217](#cst9217), [FT3168](#ft3168), [FT6x06](#ft6x06), [FT6x36](#ft6x36), [GT911](#gt911), [Si12T](#si12t) |
| VOC | [CCS811](#ccs811) |

## All Sensors

A sensor model links to its ECMA-419 documentation, which describes the properties of its samples.

| Sensor | Manufacturer | Type | Connection | Driver |
| :--- | :--- | :--- | :--- | :--- |
| <a id="aht10"></a>[AHT10](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Humidity-Temperature-Aosong-AHT10.md) | Aosong | Humidity, Temperature | I²C 0x38 | [aht10](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/aht10) |
| <a id="ak8963"></a>[AK8963](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Magnetometer-AsahiKasei-AK8963.md) | AsahiKasei | Magnetometer | I²C 0x0C to 0x0F | [ak8963](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ak8963) |
| <a id="am2320"></a>[AM2320](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Humidity-Temperature-Aosong-AM2320.md) | Aosong | Humidity, Temperature | I²C 0x5C | [am2320](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/am2320) |
| <a id="amg88xx"></a>AMG88xx | Panasonic | Temperature | I²C 0x69 | [amg88xx](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/amg88xx) |
| <a id="apds-9301"></a>APDS-9301 | Avago | Ambient light | I²C 0x39, 0x29, 0x49<br>Optional alert | [apds9301](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/apds9301) |
| <a id="apds-9960"></a>APDS-9960 | Broadcom | Ambient light, Gesture, Proximity | I²C 0x39<br>Optional alert | [apds9960](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/apds9960) |
| <a id="bme280"></a>BME280 | Bosch | Barometer, Humidity, Temperature | I²C 0x76, 0x77 | [bme280](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/bme280) |
| <a id="bme68x"></a>BME68x | Bosch | Barometer, Humidity, Temperature | I²C 0x77, 0x76 | [bme68x](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/bme68x) |
| <a id="bmi270"></a>BMI270 | Bosch | Accelerometer, Gyroscope, Magnetometer | I²C 0x68, 0x69 | [bmi270](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/bmi270) |
| <a id="bmp180"></a>[BMP180](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/AtmosphericPressure-Temperature-Bosch-BMP180.md) | Bosch | Barometer, Temperature | I²C 0x77 | [bmp180](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/bmp180) |
| <a id="bmp280"></a>[BMP280](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/AtmosphericPressure-Temperature-Bosch-BMP280.md) | Bosch | Barometer, Temperature | I²C 0x76, 0x77 | [bmp280](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/bmp280) |
| <a id="bmp384"></a>BMP384 | Bosch | Barometer, Temperature | I²C 0x77, 0x76 | [bmp384](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/bmp384) |
| <a id="capacitive-moisture-sensor"></a>[Capacitive Moisture Sensor](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Moisture-Capacitive-DFRobot-SEN0193.md) | DFRobot | Soil moisture | Analog pin | [capacitiveMoisture](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/capacitiveMoisture) |
| <a id="ccs811"></a>[CCS811](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/AirQuality-ScioSense-CCS811.md) | ScioSense | Carbon dioxide, VOC | I²C 0x5A, 0x5B | [ccs811](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ccs811) |
| <a id="chsc6x"></a>CHSC6X | Chipsemi | Touch | I²C 0x2E<br>interrupt pin | [chsc6x](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/chsc6x) |
| <a id="cst328"></a>CST328 | Hynitron | Touch | I²C 0x1A<br>Optional interrupt, reset | [cst328](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/cst328) |
| <a id="cst816"></a>CST816 | Hynitron | Touch | I²C 0x15<br>Optional interrupt, reset | [cst816](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/cst816) |
| <a id="cst816s"></a>CST816S | Hynitron | Touch | I²C 0x15<br>Optional interrupt, reset | [cst816s](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/cst816s) |
| <a id="cst9217"></a>CST9217 | Hynitron | Touch | I²C 0x5A<br>Optional interrupt, reset | [cst9217](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/cst9217) |
| <a id="ft3168"></a>FT3168 | FocalTech | Touch | I²C 0x38<br>Optional interrupt, reset | [ft3168](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ft3168) |
| <a id="ft6x06"></a>[FT6x06](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Touch-FocalTech-FT6x06.md) | FocalTech | Touch | I²C 0x38<br>Optional interrupt, reset | [ft6206](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ft6206) |
| <a id="ft6x36"></a>FT6x36 | FocalTech | Touch | I²C 0x38<br>Optional interrupt, reset | [ft6336](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ft6336) |
| <a id="gt911"></a>GT911 | Goodix | Touch | I²C 0x5D, 0x14<br>Optional interrupt | [gt911](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/gt911) |
| <a id="hc-sr04"></a>HC-SR04 |  | Proximity | Pulse width pin<br>Optional trigger | [hc-sr04](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/hc-sr04) |
| <a id="hmc5883"></a>[HMC5883](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Magnetometer-Honeywell-HMC5883.md) | Honeywell | Magnetometer | I²C 0x1E<br>Optional alert | [hmc5883](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/hmc5883) |
| <a id="htu21d"></a>[HTU21D](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Humidity-Temperature-MeasurementSpecialties-HTU21D.md) | Measurement Specialties | Humidity, Temperature | I²C 0x40 | [htu21d](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/htu21d) |
| <a id="icm42670p"></a>ICM42670P | InvenSense | Accelerometer, Gyroscope | I²C 0x68, 0x69 | [icm42670p](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/icm42670p) |
| <a id="l3gd20"></a>[L3GD20](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Gyroscope-STMicroelectronics-L3GD20.md) | STMicroelectronics | Gyroscope | I²C 0x6B, 0x6A<br>Optional alert | [l3gd20](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/l3gd20) |
| <a id="lis3dh"></a>[LIS3DH](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Accelerometer-STMicroelectronics-LIS3DH.md) | STMicroelectronics | Accelerometer | I²C 0x18, 0x19<br>Optional alert | [lis3dh](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/lis3dh) |
| <a id="lm75b"></a>[LM75B](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Temperature-NXP-LM75.md) | NXP Semiconductors | Temperature | I²C 0x48 to 0x4F<br>Optional alert | [lm75](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/lm75) |
| <a id="ltr553als"></a>LTR553ALS | Lite-On | Ambient light, Proximity | I²C 0x23 | [ltr553als](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ltr553als) |
| <a id="mag3110"></a>MAG3110 | NXP | Magnetometer | I²C 0x0E | [mag3110](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/mag3110) |
| <a id="mlx90614"></a>[MLX90614](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Temperature-Melexis-MLX90614.md) | Melexis | Temperature | I²C 0x5A, * | [mlx90614](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/mlx90614) |
| <a id="mpu6050"></a>[MPU6050](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Accelerometer-Gyroscope-InvenSense-MPU6050.md) | InvenSense | Accelerometer, Gyroscope | I²C 0x68, 0x69<br>Optional alert | [mpu6050](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/mpu6050) |
| <a id="mpu6886"></a>MPU6886 | InvenSense | Accelerometer, Gyroscope | I²C 0x68, 0x69 | [mpu6886](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/mpu6886) |
| <a id="mpu9250"></a>[MPU9250](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Accelerometer-Gyroscope-InvenSense-MPU9250.md) | InvenSense | Accelerometer, Gyroscope | I²C 0x68, 0x69<br>Optional alert | [mpu9250](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/mpu9250) |
| <a id="ntc-thermistor"></a>[NTC Thermistor](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Temperature-NTC_Thermistor.md) |  | Temperature | Analog pin | [ntcThermistor](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ntcThermistor) |
| <a id="paj7620u2"></a>PAJ7620U2 | PixArt | Gesture | I²C 0x73 | [paj7620u2](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/paj7620u2) |
| <a id="pzem-004t"></a>PZEM-004T |  | Energy | Serial, 9600 baud | [pzem-004t](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/pzem-004t) |
| <a id="qmi8658"></a>QMI8658 | QST | Accelerometer, Gyroscope | I²C 0x6B, 0x6A | [qmi8658](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/qmi8658) |
| <a id="sen0322"></a>SEN0322 | DFRobot | Oxygen | I²C 0x73, 0x70, 0x71, 0x72 | [sen0322](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/sen0322) |
| <a id="sh200q"></a>[SH200Q](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Accelerometer-Gyroscope-Senodia-SH200Q.md) | Senodia | Accelerometer, Gyroscope | I²C 0x6C, 0x6D | [sh200q](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/sh200q) |
| <a id="sht3x"></a>[SHT3x](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Humidity-Temperature-Sensirion-SHT3x.md) | Sensirion | Humidity, Temperature | I²C 0x44 | [sht3x](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/sht3x) |
| <a id="shtc3"></a>[SHTC3](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Humidity-Temperature-Sensirion-SHTC3.md) | Sensirion | Humidity, Temperature | I²C 0x70 | [shtc3](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/shtc3) |
| <a id="si12t"></a>Si12T | Silicon Labs | Touch | I²C 0x68<br>Optional interrupt | [si12t](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/si12t) |
| <a id="si7020"></a>[SI7020](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Humidity-Temperature-SiliconLabs-SI7020.md) | Silicon Labs | Humidity, Temperature | I²C 0x40 | [si7020](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/si7020) |
| <a id="si7210"></a>SI7210 | Silicon Labs | Magnetometer | I²C 0x30 to 0x33 | [si7210](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/si7210) |
| <a id="tmp102"></a>[TMP102](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Temperature-TexasInstruments-TMP102.md) | TI | Temperature | I²C 0x48 to 0x4B<br>Optional alert | [tmp102](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/tmp102) |
| <a id="tmp117"></a>[TMP117](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Temperature-TexasInstruments-TMP117.md) | TI | Temperature | I²C 0x48<br>Optional alert | [tmp117](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/tmp117) |
| <a id="ttp223"></a>TTP223 | Tontek | Switch | Digital pin | [ttp223](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/ttp223) |
| <a id="urm09"></a>[URM09](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Proximity-Temperature-DFRobot-URM09.md) | DFRobot | Proximity, Temperature | I²C 0x11, * | [urm09](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/urm09) |
| <a id="veml6035"></a>VEML6035 | Vishay | Ambient light | I²C 0x29 | [veml6035](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/veml6035) |
| <a id="vl6180"></a>[VL6180](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/AmbientLight-Proximity-STMicroelectronics-VL6180.md) | ST Microelectronics | Ambient light, Proximity | I²C 0x29 | [vl6180](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/vl6180) |
| <a id="zio-qwiic-soil-moisture-sensor"></a>[Zio Qwiic Soil Moisture Sensor](https://github.com/EcmaTC53/spec/blob/master/docs/Hardware%20Components/sensors/Moisture-SmartPrototyping-ZioQwiicSoilMoisture.md) | Smart Prototyping | Soil moisture | I²C 0x28 | [zioQwiicSoilMoisture](https://github.com/Moddable-OpenSource/moddable/tree/public/modules/drivers/sensors/zioQwiicSoilMoisture) |

The I²C addresses are those the sensor supports. The first is the default in the Sensor node.

## Built In to Boards

These sensors are built in to [boards](./boards.md). The Sensor node knows how each is connected.

| Sensor | Boards |
| :--- | :--- |
| [BMI270](#bmi270) | M5Atom S3R, M5Atom S3R Camera, M5Atom S3R Camera Kit M12, M5Stack CoreS3, M5StickS3 |
| [BMP384](#bmp384) | xG26 Dev Kit |
| [CHSC6X](#chsc6x) | XIAO MG24 Sense with Round Display |
| [CST328](#cst328) | Waveshare RP2350 Touch LCD 2.8 |
| [CST816](#cst816) | ESP32-2424S012C, Lilygo T Camera Plus S3, Waveshare ESP32-S3-Touch-LCD-1.69, Waveshare RP2040 Touch LCD 1.28 |
| [CST816S](#cst816s) | Waveshare RP2350 Touch LCD 1.28, Waveshare RP2350 Touch LCD 1.69, Waveshare RP2350 Touch LCD 2.0 |
| [CST9217](#cst9217) | Waveshare ESP32-S3-Touch-AMOLED-1.75 |
| [FT3168](#ft3168) | Waveshare ESP32-S3-Touch-AMOLED-2.06 |
| [FT6x06](#ft6x06) | M5Dial, M5Stack Core2, M5Stack CoreS3, Moddable Display 1, Moddable Display 2, Moddable One, Moddable Two, Moddable Two (I/O) |
| [FT6x36](#ft6x36) | Waveshare ESP32-P4-WIFI6-Touch-LCD-3.5, Waveshare RP2350 Touch LCD 3.5 |
| [GT911](#gt911) | M5Paper, Moddable Display 6, Moddable Six |
| ICM40627 | xG26 Dev Kit |
| [ICM42670P](#icm42670p) | ESP32-C3-DevKit-RUST-1 |
| [LIS3DH](#lis3dh) | Moddable Four |
| [MAG3110](#mag3110) | M5Stack Fire |
| [MPU6050](#mpu6050) | M5Stack Fire |
| [MPU6886](#mpu6886) | M5Atom Matrix, M5Atom S3, M5Stack Core2, M5StickC, M5StickC PLUS |
| [QMI8658](#qmi8658) | Waveshare ESP32-S3-LCD-1.3, Waveshare ESP32-S3-Touch-AMOLED-1.75, Waveshare ESP32-S3-Touch-AMOLED-2.06, Waveshare ESP32-S3-Touch-LCD-1.69, Waveshare RP2040 LCD 1.28, Waveshare RP2040 Touch LCD 1.28, Waveshare RP2350 Touch LCD 1.28, Waveshare RP2350 Touch LCD 1.69, Waveshare RP2350 Touch LCD 2.0, Waveshare RP2350 Touch LCD 2.8, Waveshare RP2350 Touch LCD 3.5 |
| [SHT3x](#sht3x) | M5Paper |
| [SHTC3](#shtc3) | ESP32-C3-DevKit-RUST-1 |
| [SI7020](#si7020) | xG26 Dev Kit |
| [SI7210](#si7210) | xG26 Dev Kit |
| [VEML6035](#veml6035) | xG26 Dev Kit |
