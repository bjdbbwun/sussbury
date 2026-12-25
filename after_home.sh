#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
$D shell input tap 540 690
sleep 2
$D shell input text "qa.verify.114@example.com"
sleep 2
$D shell input tap 540 836
sleep 2
$D shell input text "QaVerify114!x"
sleep 2
$D shell input keyevent 4
sleep 2
$D shell input tap 540 1033
sleep 30
$D exec-out screencap -p > /downloads/emu/brand-after-home.png
echo home-captured
