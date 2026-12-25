#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
$D uninstall app.sussbury.guard
timeout 70 $D install /workspace/susrepo/android/build/sussbury-1.1.7-brand.apk 2>&1 | tail -2
$D shell dumpsys package app.sussbury.guard | grep -m2 -E 'versionCode|versionName'
$D shell am start -n app.sussbury.guard/.MainActivity > /dev/null 2>&1
sleep 45
$D exec-out screencap -p > /downloads/emu/brand-after-login.png
echo after-login-captured
