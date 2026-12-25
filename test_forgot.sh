#!/usr/bin/env bash
set -u
export PATH=/tmp/sdk/platform-tools:$PATH
D="adb -s emulator-5554"

tap_text() {  # $1 = text to find
  $D shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  $D pull /sdcard/ui.xml /tmp/ui.xml >/dev/null 2>&1
  local xy
  xy=$(python3 - "$1" <<'PY'
import re, sys
want = sys.argv[1]
x = open('/tmp/ui.xml', encoding='utf-8').read()
best = None
for m in re.finditer(r'<node[^>]*>', x):
    tag = m.group(0)
    t = re.search(r'text="([^"]*)"', tag)
    if not t:
        continue
    if want in t.group(1):
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', tag)
        if b:
            a, bb, c, d = map(int, b.groups())
            best = ((a + c) // 2, (bb + d) // 2)
            break
print('%d %d' % best if best else '')
PY
)
  if [ -z "$xy" ]; then echo "NOT-FOUND: $1"; return 1; fi
  echo "tap '$1' -> $xy"
  $D shell input tap $xy
  return 0
}

shot() { $D exec-out screencap -p > "/downloads/emu/$1.png"; echo "shot $1"; }

$D install -r /workspace/susrepo/android/build/sussbury-1.0.0.apk 2>&1 | tail -1
$D shell am force-stop app.sussbury.guard
$D shell am start -n app.sussbury.guard/.MainActivity >/dev/null 2>&1
sleep 14
shot s1-login

tap_text "نسيت كلمة المرور" || exit 3
sleep 3
shot s2-forgot

tap_text "البريد الإلكتروني" || exit 4
sleep 2
$D shell input text "quoifmdp@guerrillamailblock.com"
sleep 2
$D shell input keyevent 4
sleep 2
shot s3-forgot-typed

date -u +%H:%M:%S > /tmp/send_at.txt
tap_text "أرسل رابط الاستعادة" || exit 5
sleep 1
shot s4-sending
sleep 6
shot s5-result
$D shell uiautomator dump /sdcard/ui2.xml >/dev/null 2>&1
$D pull /sdcard/ui2.xml /tmp/ui2.xml >/dev/null 2>&1
python3 - <<'PY'
import re
x=open('/tmp/ui2.xml',encoding='utf-8').read()
texts=[t for t in re.findall(r'text="([^"]*)"',x) if t.strip()]
print('SCREEN TEXTS:', ' | '.join(texts)[:600])
PY
echo "sent at: $(cat /tmp/send_at.txt)"
