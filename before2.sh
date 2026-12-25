#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
# close the ANR dialog
$D shell input tap 240 699
sleep 3
$D shell am force-stop app.sussbury.guard
sleep 1
$D shell am start -n app.sussbury.guard/.MainActivity > /dev/null 2>&1
sleep 40
$D exec-out screencap -p > /downloads/emu/brand-before-home.png
echo captured home
