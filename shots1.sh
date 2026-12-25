#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
for i in $(seq 1 16); do
  b=$(timeout 8 $D shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')
  [ "$b" = "1" ] && break
  sleep 4
done
echo boot=$b
$D shell am start -n app.sussbury.guard/.MainActivity > /dev/null 2>&1
sleep 22
$D exec-out screencap -p > /downloads/emu/s-home-top.png
# scroll to the bottom of the page
for i in 1 2 3; do $D shell input swipe 540 1500 540 400 300; sleep 2; done
sleep 3
$D exec-out screencap -p > /downloads/emu/s-home-bottom.png
echo shots-done
