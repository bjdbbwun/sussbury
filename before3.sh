#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
$D shell input tap 240 787   # Wait
sleep 18
$D exec-out screencap -p > /downloads/emu/brand-before-home.png
echo home-captured
$D shell pm clear app.sussbury.guard
sleep 2
$D shell am start -n app.sussbury.guard/.MainActivity > /dev/null 2>&1
sleep 45
$D exec-out screencap -p > /downloads/emu/brand-before-login.png
echo login-captured
