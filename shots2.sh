#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"
$D shell cmd statusbar collapse > /dev/null 2>&1
sleep 2
$D shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1
$D pull /sdcard/u.xml /tmp/u.xml > /dev/null 2>&1
B=$(python3 -c "
import re
x=open('/tmp/u.xml',encoding='utf-8').read()
for m in re.finditer(r'<node[^>]*>',x):
    s=m.group(0)
    t=re.search(r'text=\"([^\"]*)\"',s)
    b=re.search(r'bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"',s)
    if t and b and 'تجريب' in t.group(1):
        x1,y1,x2,y2=map(int,b.groups()); print((x1+x2)//2,(y1+y2)//2); break
")
echo "tap at $B"
[ -n "$B" ] && $D shell input tap $B
sleep 6
$D shell cmd statusbar expand-notifications > /dev/null 2>&1
sleep 4
$D exec-out screencap -p > /downloads/emu/s-verdict-card.png
echo shot
