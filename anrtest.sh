#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
for i in $(seq 1 22); do
  b=$(timeout 8 $D shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')
  [ "$b" = "1" ] && break
  sleep 4
done
echo "boot=$b"
$D uninstall app.sussbury.guard > /dev/null 2>&1
timeout 70 $D install /workspace/susrepo/android/build/sussbury-1.1.7-brand.apk 2>&1 | tail -1
$D shell dumpsys package app.sussbury.guard | grep -m2 -E 'versionCode|versionName'
$D logcat -c
$D shell am start -W -n app.sussbury.guard/.MainActivity 2>&1 | tail -5
sleep 12
$D exec-out screencap -p > /downloads/emu/anr-fix-login.png
echo "--- displayed / anr ---"
$D logcat -d 2>&1 | grep -E 'Displayed app.sussbury|ANR in|Timeout executing service' | tail -6
