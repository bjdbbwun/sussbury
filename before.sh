#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
for i in $(seq 1 20); do
  b=$(timeout 8 $D shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')
  [ "$b" = "1" ] && break
  sleep 4
done
echo "boot=$b"
timeout 70 $D install -r /workspace/susrepo/android/sussbury-1.1.6-1b0991df.apk 2>&1 | tail -2
$D shell dumpsys package app.sussbury.guard | grep -m2 -E 'versionCode|versionName'
$D shell am force-stop app.sussbury.guard
sleep 1
$D shell am start -n app.sussbury.guard/.MainActivity > /dev/null 2>&1
sleep 14
$D exec-out screencap -p > /downloads/emu/brand-before-1.png
$D shell uiautomator dump /sdcard/x.xml > /dev/null 2>&1
$D pull /sdcard/x.xml /tmp/x.xml > /dev/null 2>&1
python3 -c "
import re
x=open('/tmp/x.xml',encoding='utf-8').read()
for m in re.finditer(r'<node[^>]*>',x):
    t=re.search(r'text=\"([^\"]*)\"',m.group(0)); b=re.search(r'bounds=\"([^\"]*)\"',m.group(0))
    if t and t.group(1): print(repr(t.group(1)), b.group(1) if b else '')
"
