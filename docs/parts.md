# Pocket pet — first purchase list (DRAFT, 2026-12-19)

Goal (owner): about 5 different board types, a few duplicates, enough to experiment on this and other projects for a
few years. Not dozens. **Every spec below is from a quick look, not a datasheet: check the listing (PSRAM size, flash,
battery connector and polarity, camera) before ordering.** Prices are not listed on purpose; check at order time.

Where: integrated display boards from the maker (Waveshare directly or its official store) or a distributor; bare boards
and sensors from distributors (DigiKey, Mouser, Adafruit, SparkFun, Seeed, DFRobot) or AliExpress (cheaper, but watch for
mislabelled flash/PSRAM and slow shipping); LiPo batteries from a domestic seller with real specs.

## Boards (5 types)
| # | Board | Why | Qty |
|---|---|---|---|
| 1 | Waveshare ESP32-S3-Touch-LCD-1.85B | the small touch board with speaker, mics, IMU and battery connector; likely the portable candidate (verify shape) | 2 |
| 2 | Waveshare ESP32-S3-Touch-LCD-2 (2", has a printable case) | the square comparison | 1-2 |
| 3 | Waveshare 1.75" AMOLED round touch board | round, AMOLED comparison; sleeps at near-zero power | 1 |
| 4 | Waveshare ESP32-S3-Touch-LCD-3.5B-C (camera version) | the home view and a camera test | 1 |
| 5 | Bare ESP32-S3 devkit, 16 MB flash + 8 MB PSRAM | general projects, wiring tests, the most extendable | 3 |
| 6 | M5Stack CoreS3 (the full one; NOT the Lite or SE, which drop the camera/IMU/proximity) | closest all-in-one: 2" touch, camera, dual mics, 1 W speaker, IMU + compass, proximity/light, RTC, microSD, 500 mAh battery. No vibration motor found. Check its size against the pocket limit | 1 |
| 7 | Seeed XIAO ESP32S3 Sense + Seeed Round Display for XIAO (1.28", 240x240, touch, RTC, LiPo charger) | tiny modular option (about 39-43 mm) with camera + mic; no speaker, add an I2S amp | 1 each |
Optional: a couple of ESP32-C3/C6 boards for tiny side projects.

Extending boards: prefer ones with Qwiic/STEMMA QT/Grove I2C ports. Vibration = coin motor + I2C haptic driver
(DRV2605L), which needs no spare GPIO. Display boards often leave few free pins: check before relying on one for expansion.

## Audio
INMP441 I2S mics (x3), MAX98357A I2S amps (x3), 3 W 4-8 ohm small speakers (x3).

## Sensors and bits
IMU (MPU6050 or better) x2; proximity/light/gesture (APDS9960) x2; capacitive touch pads (TTP223) x4; vibration motors
x3 + haptic driver (DRV2605L) x2; RTC (DS3231) x2; fuel gauge (MAX17048) x2; WS2812 LEDs; small OLED x1; OV5640/OV2640
camera module (only if board 4 or 6 is not enough).

## Power
USB-C LiPo charger boards with protection x3; 3.7 V LiPo cells, 1000-2000 mAh, x4-5 **with the connector your boards
use (check polarity against each board's pinout: mismatched JST plugs are a common board-killer)**; spare JST-PH and
JST-SH pigtails.

## Basics
USB-C data cables x5, microSD cards x3, header kits, jumper wires, breadboards x3, heat-shrink, multimeter (if none).

## Not yet
Shell filament and hardware (after the board is chosen); a second set of everything.
