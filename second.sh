#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
# second cold start on the same install, for the variance
$D shell am force-stop app.sussbury.guard
sleep 2
$D logcat -c
$D shell am start -W -n app.sussbury.guard/.MainActivity 2>&1 | grep -E 'TotalTime'
sleep 6
$D logcat -d 2>&1 | grep -E 'Displayed app.sussbury|ANR in' | tail -3
$D exec-out screencap -p > /downloads/emu/anr-fix-login.png
echo shot
