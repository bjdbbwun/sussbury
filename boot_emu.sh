#!/usr/bin/env bash
set -u
export ANDROID_SDK_ROOT=/tmp/sdk
export ANDROID_HOME=/tmp/sdk
export PATH=/tmp/sdk/platform-tools:$PATH
rm -rf /home/sandbox/.android/avd/running/* /home/sandbox/.android/avd/t24.avd/*.lock
setsid /tmp/emu31/emulator/emulator -avd t24 -no-accel -no-window -no-audio -no-boot-anim \
  -gpu swiftshader_indirect -memory 1024 -no-snapshot -feature -ModemSimulator \
  < /dev/null > /tmp/emu24d.log 2>&1 &
disown
sleep 25
adb devices
ps -eo pid,rss,comm --sort=-rss | head -2
